"""Fixtures numéricos de Macro 3 (crecimiento económico), calculados de forma independiente.

No reutiliza las fórmulas cerradas del motor TypeScript: resuelve cada modelo con métodos
numéricos genéricos de SciPy (raíces con brentq, optimización con minimize_scalar e
integración de las ecuaciones diferenciales con solve_ivp a tolerancia 1e-11). Así la prueba
de paridad (frontend/src/app/macro3/fixtures.spec.ts) compara dos caminos distintos hacia el
mismo número.

Uso (desde la raíz del repositorio, con numpy y scipy):

    python tools/fixtures_macro3.py

Salida: frontend/src/app/macro3/fixtures.json
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import brentq, minimize_scalar

RAIZ = Path(__file__).resolve().parents[1]
SALIDA = RAIZ / "frontend" / "src" / "app" / "macro3" / "fixtures.json"
TOL = dict(rtol=1e-11, atol=1e-13, method="DOP853")


def integrar(f, y0, t1, ts=None):
    sol = solve_ivp(f, (0.0, t1), y0, dense_output=True, **TOL)
    assert sol.success, sol.message
    return sol


# ---------------------------------------------------------------- Solow-Swan
def solow(p):
    A, a, s, d, n, g = p["A"], p["alpha"], p["s"], p["delta"], p["n"], p["g"]
    rep = n + g + d
    f = lambda k: A * k ** a
    k = brentq(lambda k: s * f(k) - rep * k, 1e-9, 1e9, xtol=1e-14, rtol=1e-15)
    oro = minimize_scalar(lambda k: -(f(k) - rep * k), bounds=(1e-9, 1e6), method="bounded", options={"xatol": 1e-12})
    k0 = 0.4 * k
    sol = integrar(lambda t, y: [s * f(y[0]) - rep * y[0]], [k0], 60.0)
    # Vida media: primer t en que k^(1−α) cerró la mitad de la brecha (raíz sobre la solución densa).
    z = lambda t: sol.sol(t)[0] ** (1 - a)
    zs, z0 = k ** (1 - a), k0 ** (1 - a)
    tmedia = brentq(lambda t: z(t) - (zs + z0) / 2, 0, 60)
    return {
        "k": k, "y": f(k), "c": (1 - s) * f(k), "kOro": oro.x, "cOro": -oro.fun,
        "k0": k0, "kT10": float(sol.sol(10.0)[0]), "kT25": float(sol.sol(25.0)[0]), "vidaMedia": tmedia,
        "gammaK0": s * A * k0 ** (a - 1) - rep,
    }


# ---------------------------------------------------------------- AK y Sobelow (ahorro constante)
def ak(p):
    A, s, d, n, B, a = p["A"], p["s"], p["delta"], p["n"], p["B"], p["alpha"]
    f = lambda k: A * k + B * k ** a
    sol = integrar(lambda t, y: [s * f(y[0]) - (d + n) * y[0]], [p["k0"]], 40.0)
    out = {"kT10": float(sol.sol(10.0)[0]), "kT40": float(sol.sol(40.0)[0])}
    if B > 0 and s * A < d + n:
        out["kss"] = brentq(lambda k: s * f(k) / k - (d + n), 1e-9, 1e9, xtol=1e-14)
    # Tasa de crecimiento del producto en t = 10 por derivada numérica de ln y.
    h = 1e-4
    out["gy10"] = (math.log(f(sol.sol(10 + h)[0])) - math.log(f(sol.sol(10 - h)[0]))) / (2 * h)
    return out


# ---------------------------------------------------------------- AK con hogares que optimizan
def ak_optimo(p):
    """Busca por disparo el consumo inicial que mantiene c/k acotado (senda óptima) y mide su crecimiento."""
    A, d, n, rho, th, tau = p["A"], p["delta"], p["n"], p["rho"], p["theta"], p["tau"]
    if p["modelo"] == "humano":
        # Óptimo estático: maximizar A·K^α·H^(1−α) con K + H = W = 1.
        a = p["alpha"]
        res = minimize_scalar(lambda x: -(A * x ** a * (1 - x) ** (1 - a)), bounds=(1e-9, 1 - 1e-9), method="bounded", options={"xatol": 1e-13})
        At, kshare = -res.fun, res.x
    else:
        At, kshare = A, None
    r = (1 - tau) * (At - d)

    def explota(c0, T=200.0):
        # ċ = c·(r − ρ)/θ ; k̇ = (Ã − δ − n)·k − c, con k₀ = 1. Devuelve +1 si k → ∞ más rápido que c (ahorro de más), −1 si k < 0.
        sol = solve_ivp(lambda t, y: [y[0] * (r - rho) / th, (At - d - n) * y[1] - y[0]], (0, T), [c0, 1.0], **TOL,
                        events=lambda t, y: y[1])
        if sol.t_events[0].size:
            return -1
        c, k = sol.y[0, -1], sol.y[1, -1]
        return 1 if c / k < 0.5 * c0 else 0
    lo, hi = 1e-9, At
    for _ in range(80):
        mid = (lo + hi) / 2
        e = explota(mid)
        if e == -1:
            hi = mid
        else:
            lo = mid
    c0 = (lo + hi) / 2
    gamma = (r - rho) / th
    return {"At": At, "r": r, "cK": c0, "gamma": gamma, "s": 1 - c0 / At, "kShare": kshare}


# ---------------------------------------------------------------- Romer 86 / Frankel
def frankel(p):
    A, a, e, s, d = p["A"], p["alpha"], p["eta"], p["s"], p["delta"]
    sol = integrar(lambda t, y: [s * A * y[0] ** (a + e) - d * y[0]], [p["K0"]], 20.0)
    out = {"KT5": float(sol.sol(5.0)[0]), "KT20": float(sol.sol(20.0)[0])}
    if abs(a + e - 1) > 1e-9 and d > 0:
        out["Kss"] = brentq(lambda K: s * A * K ** (a + e - 1) - d, 1e-12, 1e12, xtol=1e-14, rtol=1e-15)
    return out


def romer86(p):
    """Mercado: la empresa toma A·K^η como dado; planificador: internaliza. Se obtiene r por derivada numérica."""
    A, a, L, d, rho, th, sig = p["A"], p["alpha"], p["L"], p["delta"], p["rho"], p["theta"], p["sigma"]
    K = 3.7  # nivel arbitrario: con α + η = 1 los rendimientos no dependen de K
    # Producto agregado de una empresa representativa que usa K_i dado el conocimiento κ = K (Sala, cap. 7):
    # Y = A·K_i^α·(κ·L)^(1−α) con κ = K/L... en per cápita y = A·L^(1−α)·k cuando K_i = K.
    Y = lambda Ki, Kagg: A * Ki ** a * Kagg ** (1 - a) * L ** (1 - a)
    h = 1e-6
    pm_privado = (Y(K + h, K) - Y(K - h, K)) / (2 * h)
    pm_social = (Y(K + h, K + h) - Y(K - h, K - h)) / (2 * h)
    rm = (1 + sig) * pm_privado - d
    rp = pm_social - d
    return {"rMercado": rm, "rPlan": rp, "gMercado": (rm - rho) / th, "gPlan": (rp - rho) / th}


# ---------------------------------------------------------------- Ramsey (con y sin progreso técnico)
def ramsey(p):
    """Disparo sobre el sistema (k, c) completo: busca c₀ tal que la senda no cruce k̇ = 0 ni ċ = 0 de más."""
    A, a, d, n, rho, th, x = p["A"], p["alpha"], p["delta"], p["n"], p["rho"], p["theta"], p["x"]
    f = lambda k: A * k ** a
    fp = lambda k: a * A * k ** (a - 1)
    rep = x + n + d
    kss = brentq(lambda k: fp(k) - d - rho - th * x, 1e-9, 1e9, xtol=1e-14, rtol=1e-15)
    css = f(kss) - rep * kss
    koro = brentq(lambda k: fp(k) - rep, 1e-9, 1e12, xtol=1e-14, rtol=1e-15)
    sis = lambda t, y: [f(y[0]) - y[1] - rep * y[0], y[1] * (fp(y[0]) - d - rho - th * x) / th]

    def clase(c0, k0):
        # +1: consumo demasiado alto (k̇ < 0 con k < k*); −1: demasiado bajo (k̇ > 0 con k > k*).
        alto = lambda t, y: (f(y[0]) - y[1] - rep * y[0]) if y[0] < kss else 1.0
        bajo = lambda t, y: -(f(y[0]) - y[1] - rep * y[0]) if y[0] > kss else 1.0
        alto.terminal = bajo.terminal = True
        alto.direction = bajo.direction = -1
        sol = solve_ivp(sis, (0, 3000), [k0, c0], events=[alto, bajo], rtol=1e-12, atol=1e-14, method="DOP853")
        if sol.t_events[0].size:
            return 1
        if sol.t_events[1].size:
            return -1
        return 1 if sol.y[0, -1] < kss else -1

    def c0de(k0):
        lo, hi = 1e-12, f(k0) * 1.0
        for _ in range(70):
            m = (lo + hi) / 2
            if clase(m, k0) == 1:
                hi = m
            else:
                lo = m
        return (lo + hi) / 2

    k0 = p["k0rel"] * kss
    c0 = c0de(k0)
    sol = solve_ivp(sis, (0, 25), [k0, c0], dense_output=True, rtol=1e-12, atol=1e-14, method="DOP853")
    # Raíz estable por diferencias finitas del jacobiano.
    h = 1e-6
    J = np.array([[(sis(0, [kss + h, css])[i] - sis(0, [kss - h, css])[i]) / (2 * h),
                   (sis(0, [kss, css + h])[i] - sis(0, [kss, css - h])[i]) / (2 * h)] for i in range(2)])
    lam = min(np.linalg.eigvals(J).real)
    return {
        "k": kss, "c": css, "y": f(kss), "s": 1 - css / f(kss), "r": fp(kss) - d, "kOro": koro,
        "lambda": float(lam), "k0": k0, "c0": c0,
        "kT10": float(sol.sol(10.0)[0]), "kT25": float(sol.sol(25.0)[0]),
    }


# ---------------------------------------------------------------- Romer (1990) y laboratorio
def _monopolio(a, L1, subsidio_intermedios, techo=None):
    """Cantidad y beneficio del monopolista por optimización numérica (costo unitario 1)."""
    # Los productores finales pagan α·p si hay subsidio a intermedios; su demanda es p·factor = α·L1^(1−α)·x^(α−1).
    factor = a if subsidio_intermedios else 1.0
    precio = lambda x: a * L1 ** (1 - a) * x ** (a - 1) / factor
    res = minimize_scalar(lambda lx: -((precio(math.exp(lx)) - 1) * math.exp(lx)), bounds=(-40, 40), method="bounded",
                          options={"xatol": 1e-13})
    x = math.exp(res.x)
    return x, (precio(x) - 1) * x


def romer90(p):
    a, lam, L, rho, th = p["alpha"], p["lambda"], p["L"], p["rho"], p["theta"]
    pol, sI = p["politica"], p.get("sI", 0.0)
    inter = pol == "intermedios"
    sub = sI if pol == "id" else 0.0
    if p["modelo"] == "equipo":
        x, pi = _monopolio(a, L, inter)
        r = lam * pi / (1 - sub)
        g = max(0.0, (r - rho) / th)
        # Planificador: Ψ = max_x (L^(1−α) x^α − x), y el rendimiento social de la I+D es λΨ.
        res = minimize_scalar(lambda lx: -(L ** (1 - a) * math.exp(lx) ** a - math.exp(lx)), bounds=(-40, 40),
                              method="bounded", options={"xatol": 1e-13})
        psi = -res.fun
        gp = (lam * psi - rho) / th
        return {"g": g, "r": r if g > 0 else rho, "gPlan": gp, "pi": pi, "x": x, "xPlan": math.exp(res.x)}
    # Romer (1990) con trabajo en I+D: equilibrio por raíz en g de Euler = arbitraje.
    def arbitraje(g):
        L1 = L - g / lam
        x, pi = _monopolio(a, L1, inter)
        # salario = producto marginal de L1 por variedad: (1 − α) L1^(−α) x^α
        w = (1 - a) * L1 ** (-a) * x ** a
        return lam * pi / (w * (1 - sub))
    h = lambda g: arbitraje(g) - (rho + th * g)
    g = brentq(h, 0.0, lam * L * (1 - 1e-9), xtol=1e-15) if h(0.0) > 0 else 0.0
    # Planificador: asignación constante de L1 que maximiza la utilidad de la senda (forma cerrada de la
    # integral para C = Ψ·M·L1 con Ṁ = λM(L − L1)); se optimiza numéricamente sobre L1.
    psi = (1 - a) * a ** (a / (1 - a))

    def utilidad(L1):
        gg = lam * (L - L1)
        if abs(th - 1) < 1e-12:
            return math.log(psi * L1) / rho + gg / rho ** 2
        den = rho - (1 - th) * gg
        if den <= 0:
            return -1e300
        return (psi * L1) ** (1 - th) / ((1 - th) * den)
    res = minimize_scalar(lambda L1: -utilidad(L1), bounds=(1e-9, L), method="bounded", options={"xatol": 1e-14})
    gp = lam * (L - res.x)
    xm, pim = _monopolio(a, L - g / lam, inter)
    return {"g": g, "r": rho + th * g, "gPlan": gp, "L2": g / lam, "L2Plan": gp / lam, "pi": pim, "x": xm}


# ---------------------------------------------------------------- Schumpeter (cap. 4)
def schumpeter(p):
    a, sg, lam, L, gam, chi = p["alpha"], p["sigma"], p["lambda"], p["L"], p["gamma"], p["chi"]
    # Monopolista con precio límite χ (por unidad de A·L = 1): p(x) = α x^(α−1), elige x con p ≤ χ.
    precio = lambda x: a * x ** (a - 1)
    x_lim = (a / chi) ** (1 / (1 - a))  # cantidad a la que p = χ
    res = minimize_scalar(lambda lx: -((precio(math.exp(lx)) - 1) * math.exp(lx)), bounds=(math.log(x_lim), 40),
                          method="bounded", options={"xatol": 1e-13})
    cand = [math.exp(res.x), x_lim]
    pi = max((precio(x) - 1) * x for x in cand)
    # Investigación: maximiza λ n^σ π L − n.
    rn = minimize_scalar(lambda ln_: -(lam * math.exp(ln_) ** sg * pi * L - math.exp(ln_)), bounds=(-60, 20),
                         method="bounded", options={"xatol": 1e-13})
    n = math.exp(rn.x)
    mu = lam * n ** sg
    return {"pi": pi, "n": n, "mu": mu, "g": mu * (gam - 1), "drastica": chi >= 1 / a}


# ---------------------------------------------------------------- Aghion-Howitt 5.4
def aghion_howitt(p):
    a, sg, lam, gam, s, d = p["alpha"], p["sigma"], p["lambda"], p["gamma"], p["s"], p["delta"]

    def g_de(k):
        # Beneficio del monopolista por unidad de A con renta del capital R = α² k^(α−1) (equilibrio en el
        # mercado de capital), obtenido maximizando α x^α − R x numéricamente.
        R = a * a * k ** (a - 1)
        res = minimize_scalar(lambda lx: -(a * math.exp(lx) ** a - R * math.exp(lx)), bounds=(-60, 60),
                              method="bounded", options={"xatol": 1e-13})
        pi = -res.fun
        rn = minimize_scalar(lambda ln_: -(lam * math.exp(ln_) ** sg * pi - math.exp(ln_)), bounds=(-80, 20),
                             method="bounded", options={"xatol": 1e-13})
        return min(lam * math.exp(rn.x) ** sg, 1.0) * (gam - 1)
    k = brentq(lambda k: s * k ** (a - 1) - d - g_de(k), 1e-6, 1e6, xtol=1e-13)
    k0 = p["k0rel"] * k
    kk = k0
    for _ in range(30):
        g = g_de(kk)
        kk = ((1 - d) * kk + s * kk ** a) / (1 + g)
    return {"kappa": k, "g": g_de(k), "kappa30": kk}


# ---------------------------------------------------------------- Acemoglu-Ventura (A&H 2.5)
def _demandas(Kp, a, precio_propio, precio_ajeno):
    """Máximo de Y − p₁X₁ − p₂X₂ con Y = K^α(X₁^½X₂^½)^(1−α), por optimización anidada en logaritmos."""
    def interior(lx1):
        X1 = math.exp(lx1)
        r = minimize_scalar(lambda l2: -(Kp ** a * (X1 ** 0.5 * math.exp(l2) ** 0.5) ** (1 - a) - precio_ajeno * math.exp(l2)),
                            bounds=(-60, 60), method="bounded", options={"xatol": 1e-13})
        return r.x, -r.fun - precio_propio * X1
    r = minimize_scalar(lambda l1: -interior(l1)[1], bounds=(-60, 60), method="bounded", options={"xatol": 1e-13})
    X1 = math.exp(r.x)
    X2 = math.exp(interior(r.x)[0])
    return X1, X2, Kp ** a * (X1 ** 0.5 * X2 ** 0.5) ** (1 - a)


def ventura(p):
    a, s, sf, d = p["alpha"], p["s"], p["sf"], p["delta"]
    kR0 = p["kR0"]

    def balanza(lpf):
        pf = math.exp(lpf)
        # Doméstico (unidades del bien doméstico): su intermedio cuesta 1, el extranjero pf.
        _, Xf, _ = _demandas(kR0, a, 1.0, pf)
        # Extranjero (unidades del bien extranjero, K_f = 1): el intermedio doméstico cuesta 1/pf.
        _, Xd, _ = _demandas(1.0, a, 1.0, 1.0 / pf)
        return math.log(pf * Xf) - math.log(Xd)
    pf = math.exp(brentq(balanza, -20, 20, xtol=1e-12))
    _, _, Y = _demandas(kR0, a, 1.0, pf)
    _, _, Yf = _demandas(1.0, a, 1.0, 1.0 / pf)
    A0, Af0 = Y / kR0, Yf
    # k̇_R/k_R = s·A − s_f·A_f con A y A_f por el equilibrio comercial en cada instante (ODE independiente
    # de la solución tanh del motor; aquí se usa la productividad hallada numéricamente, escalada en k_R).
    e = (1 - a) / 2

    def f(t, y):
        kR = math.exp(y[0])
        return [s * A0 * (kR / kR0) ** (-e) - sf * Af0 * (kR / kR0) ** e]
    sol = integrar(f, [math.log(kR0)], 60.0)
    kRss = brentq(lambda lk: f(0, [lk])[0], -30, 30, xtol=1e-14)
    return {"pf0": pf, "A0": A0, "Af0": Af0, "g0": s * A0 - d, "gf0": sf * Af0 - d, "kRss": math.exp(kRss),
            "kR40": float(math.exp(sol.sol(40.0)[0]))}


CASOS = {
    "solow": [
        {"A": 1, "alpha": 0.5, "s": 0.3, "delta": 0.08, "n": 0.05, "g": 0.02},
        {"A": 1.3, "alpha": 0.33, "s": 0.22, "delta": 0.05, "n": 0.01, "g": 0.02},
        {"A": 0.8, "alpha": 0.7, "s": 0.6, "delta": 0.1, "n": 0.0, "g": 0.0},
        {"A": 2.5, "alpha": 0.2, "s": 0.1, "delta": 0.02, "n": 0.03, "g": 0.05},
    ],
    "ak": [
        {"A": 0.5, "s": 0.2, "delta": 0.05, "n": 0.01, "B": 0, "alpha": 0.5, "k0": 1},
        {"A": 0.5, "s": 0.2, "delta": 0.05, "n": 0.01, "B": 1, "alpha": 0.5, "k0": 0.25},
        {"A": 0.2, "s": 0.2, "delta": 0.05, "n": 0.01, "B": 1, "alpha": 0.5, "k0": 1},
        {"A": 0.25, "s": 0.2, "delta": 0.05, "n": 0.01, "B": 2, "alpha": 0.3, "k0": 3},
    ],
    "akOptimo": [
        {"A": 0.12, "delta": 0.03, "n": 0.01, "rho": 0.03, "theta": 2, "tau": 0, "modelo": "ak", "alpha": 0.3},
        {"A": 0.12, "delta": 0.03, "n": 0.01, "rho": 0.03, "theta": 2, "tau": 0.25, "modelo": "ak", "alpha": 0.3},
        {"A": 0.2, "delta": 0.05, "n": 0.0, "rho": 0.02, "theta": 1.5, "tau": 0.1, "modelo": "ak", "alpha": 0.3},
        {"A": 0.22, "delta": 0.03, "n": 0.01, "rho": 0.03, "theta": 2, "tau": 0, "modelo": "humano", "alpha": 0.3},
    ],
    "frankel": [
        {"A": 0.5, "alpha": 0.4, "eta": 0.4, "s": 0.2, "delta": 0.05, "K0": 1},
        {"A": 0.5, "alpha": 0.4, "eta": 0.6, "s": 0.2, "delta": 0.05, "K0": 1},
        {"A": 0.5, "alpha": 0.4, "eta": 0.7, "s": 0.2, "delta": 0.05, "K0": 1},
        {"A": 1.0, "alpha": 0.3, "eta": 0.2, "s": 0.3, "delta": 0.1, "K0": 5},
    ],
    "romer86": [
        {"A": 0.15, "alpha": 0.4, "L": 1, "delta": 0.02, "rho": 0.02, "theta": 2, "sigma": 0},
        {"A": 0.15, "alpha": 0.4, "L": 2, "delta": 0.02, "rho": 0.02, "theta": 2, "sigma": 1.5},
        {"A": 0.3, "alpha": 0.6, "L": 0.5, "delta": 0.05, "rho": 0.03, "theta": 3, "sigma": 0.2},
    ],
    "ramsey": [
        {"A": 1, "alpha": 0.5, "delta": 0.05, "n": 0.01, "rho": 0.05, "theta": 2, "x": 0, "k0rel": 0.5},
        {"A": 1, "alpha": 0.5, "delta": 0.05, "n": 0.01, "rho": 0.03, "theta": 2, "x": 0.01, "k0rel": 0.5},
        {"A": 1.5, "alpha": 0.3, "delta": 0.04, "n": 0.02, "rho": 0.04, "theta": 1, "x": 0.02, "k0rel": 1.6},
        {"A": 0.8, "alpha": 0.4, "delta": 0.08, "n": 0.0, "rho": 0.02, "theta": 0.6, "x": 0.03, "k0rel": 0.2},
    ],
    "romer90": [
        {"modelo": "trabajo", "alpha": 0.5, "lambda": 0.01, "L": 10, "rho": 0.02, "theta": 1, "politica": "ninguna", "sI": 0},
        {"modelo": "trabajo", "alpha": 0.4, "lambda": 0.01, "L": 12, "rho": 0.03, "theta": 2, "politica": "id", "sI": 0.5},
        {"modelo": "trabajo", "alpha": 0.5, "lambda": 0.01, "L": 10, "rho": 0.02, "theta": 1.5, "politica": "intermedios", "sI": 0},
        {"modelo": "equipo", "alpha": 0.5, "lambda": 0.064, "L": 10, "rho": 0.02, "theta": 1, "politica": "ninguna", "sI": 0},
        {"modelo": "equipo", "alpha": 0.4, "lambda": 0.05, "L": 8, "rho": 0.03, "theta": 1.5, "politica": "id", "sI": 0.3},
        {"modelo": "equipo", "alpha": 0.5, "lambda": 0.064, "L": 10, "rho": 0.02, "theta": 2, "politica": "intermedios", "sI": 0},
    ],
    "schumpeter": [
        {"alpha": 0.5, "sigma": 0.5, "lambda": 0.5, "L": 10, "gamma": 1.25, "chi": 3},
        {"alpha": 0.5, "sigma": 0.5, "lambda": 0.5, "L": 10, "gamma": 1.25, "chi": 1.5},
        {"alpha": 0.3, "sigma": 0.6, "lambda": 0.3, "L": 5, "gamma": 1.5, "chi": 2},
    ],
    "aghionHowitt": [
        {"alpha": 0.5, "sigma": 0.5, "lambda": 0.5, "gamma": 1.25, "s": 0.2, "delta": 0.05, "k0rel": 0.5},
        {"alpha": 0.3, "sigma": 0.4, "lambda": 0.8, "gamma": 1.1, "s": 0.25, "delta": 0.06, "k0rel": 2},
        {"alpha": 0.6, "sigma": 0.5, "lambda": 0.3, "gamma": 1.4, "s": 0.15, "delta": 0.03, "k0rel": 1.2},
    ],
    "ventura": [
        {"alpha": 0.5, "s": 0.3, "sf": 0.2, "delta": 0.04, "kR0": 1},
        {"alpha": 0.4, "s": 0.25, "sf": 0.15, "delta": 0.03, "kR0": 0.5},
        {"alpha": 0.6, "s": 0.2, "sf": 0.3, "delta": 0.05, "kR0": 3},
    ],
}

FUNCIONES = {"solow": solow, "ak": ak, "akOptimo": ak_optimo, "frankel": frankel, "romer86": romer86, "ramsey": ramsey,
             "romer90": romer90, "schumpeter": schumpeter, "aghionHowitt": aghion_howitt, "ventura": ventura}



def main():
    salida = {}
    for nombre, casos in CASOS.items():
        salida[nombre] = [{"p": p, "esperado": FUNCIONES[nombre](p)} for p in casos]
        print(f"{nombre}: {len(casos)} casos")
    SALIDA.write_text(json.dumps(salida, indent=1, ensure_ascii=False), encoding="utf-8")
    print("Escrito", SALIDA)


if __name__ == "__main__":
    main()
