"""Fixtures numéricos de Econometría 1, calculados de forma independiente.

Reproduce los datos simulados del motor TypeScript (mismo generador mulberry32 y mismas normales de
Box-Muller, con las mismas semillas) y los estima con statsmodels y SciPy, sin reutilizar las
fórmulas del motor: MCO y sus pruebas con statsmodels.OLS, errores de White con cov_type="HC0",
White y Durbin-Watson con statsmodels.stats, MCP con WLS, logit y probit con statsmodels.Logit y
Probit, potencia con la t no central de SciPy. Cochrane-Orcutt, Goldfeld-Quandt, Chow y
Breusch-Godfrey se arman con regresiones de statsmodels. La prueba de paridad
(frontend/src/app/econometria1/fixtures.spec.ts) compara los dos caminos.

Uso (desde la raíz del repositorio, con numpy, scipy y statsmodels):

    python tools/fixtures_econometria1.py

Salida: frontend/src/app/econometria1/fixtures.json
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import statsmodels.api as sm
from scipy import stats
from statsmodels.stats.diagnostic import het_white
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.stats.stattools import durbin_watson

RAIZ = Path(__file__).resolve().parents[1]
SALIDA = RAIZ / "frontend" / "src" / "app" / "econometria1" / "fixtures.json"
M32 = 0xFFFFFFFF


# ---------------------------------------------------------------- números aleatorios (copia de azar.ts)
def generador(semilla: int):
    estado = [semilla & M32]

    def u() -> float:
        estado[0] = (estado[0] + 0x6D2B79F5) & M32
        t = estado[0]
        t = ((t ^ (t >> 15)) * (t | 1)) & M32
        t = (t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & M32)) & M32)) & M32
        return ((t ^ (t >> 14)) & M32) / 4294967296

    return u


def normal(u) -> float:
    u1 = 1 - u()
    u2 = u()
    return math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)


def normales_pares(u, n: int) -> list[float]:
    """Las dos normales de cada par de Box-Muller (fuenteNormal)."""
    out: list[float] = []
    while len(out) < n:
        r = math.sqrt(-2 * math.log(1 - u()))
        th = 2 * math.pi * u()
        out += [r * math.cos(th), r * math.sin(th)]
    return out[:n]


def perturbaciones(u, tipo: str, n: int) -> list[float]:
    if tipo == "uniforme":
        return [math.sqrt(3) * (2 * u() - 1) for _ in range(n)]
    z = normales_pares(u, n)
    return [(v * v - 1) / math.sqrt(2) for v in z] if tipo == "asimetrica" else z


def semilla_replica(semilla: int, r: int) -> int:
    return (semilla * 7919 + 104729 * (r + 1)) & M32


PRINCIPAL = 999_983


# ---------------------------------------------------------------- utilidades
def ols(y, X):
    return sm.OLS(np.asarray(y, float), np.asarray(X, float)).fit()


def con_cte(*cols):
    return np.column_stack([np.ones(len(cols[0]))] + [np.asarray(c, float) for c in cols])


def lista(v):
    return [float(x) for x in np.asarray(v).ravel()]


# ---------------------------------------------------------------- regresión simple
def simple(p):
    u = generador(p["semilla"])
    x = [p["mx"] + p["sx"] * normal(u) for _ in range(p["n"])]
    e = perturbaciones(generador(semilla_replica(p["semilla"], PRINCIPAL)), p.get("errores", "normal"), p["n"])
    y = [p["b0"] + p["b1"] * xi + p["sigma"] * ei for xi, ei in zip(x, e)]
    r = ols(y, con_cte(x))
    nivel = p["nivel"]
    pr = r.get_prediction(np.array([[1.0, p["x0"]]])).summary_frame(alpha=1 - nivel)
    sxx = float(np.sum((np.array(x) - np.mean(x)) ** 2))
    ee_v = p["sigma"] / math.sqrt(sxx)
    gl = p["n"] - 2
    lam = (p["b1"] - p["b10"]) / ee_v
    c = stats.t.ppf(1 - p["alfa"] / 2, gl)
    potencia = stats.nct.sf(c, gl, lam) + stats.nct.cdf(-c, gl, lam)
    return {
        "x3": x[:3], "y3": y[:3],
        "b": lista(r.params), "ee": lista(r.bse), "t": lista(r.tvalues), "p": lista(r.pvalues),
        "r2": r.rsquared, "r2aj": r.rsquared_adj, "F": r.fvalue, "pF": r.f_pvalue, "scr": r.ssr,
        "y0": float(pr["mean"].iloc[0]),
        "media": [float(pr["mean_ci_lower"].iloc[0]), float(pr["mean_ci_upper"].iloc[0])],
        "pred": [float(pr["obs_ci_lower"].iloc[0]), float(pr["obs_ci_upper"].iloc[0])],
        "eeVerdadero": ee_v, "potencia": float(potencia),
    }


# ---------------------------------------------------------------- formas funcionales
def formas(p):
    f = p["forma"]
    u = generador(p["semilla"])
    x = [1 + 19 * u() for _ in range(p["n"])]
    ue = generador(semilla_replica(p["semilla"], 31337))
    tx = {"loglog": np.log, "linlog": np.log, "reciproca": lambda v: 1 / v, "loglin": lambda v: v}[f]
    logy = f in ("loglog", "loglin")
    y = []
    for xi in x:
        g = p["a"] + p["b"] * float(tx(xi)) + p["sigma"] * normal(ue)
        y.append(math.exp(g) if logy else g)
    gy = np.log(y) if logy else np.array(y)
    r = ols(gy, con_cte(tx(np.array(x))))
    return {"y3": y[:3], "b": lista(r.params), "ee": lista(r.bse), "r2": r.rsquared}


# ---------------------------------------------------------------- regresión múltiple
def multiple(p):
    u = generador(p["semilla"])
    c = math.sqrt(1 - p["rho"] ** 2)
    x1, x2 = [], []
    for _ in range(p["n"]):
        z1, z2 = normal(u), normal(u)
        x1.append(10 + p["s1"] * z1)
        x2.append(10 + p["s2"] * (p["rho"] * z1 + c * z2))
    e = perturbaciones(generador(semilla_replica(p["semilla"] + 5000, PRINCIPAL)), "normal", p["n"])
    y = [p["b0"] + p["b1"] * a + p["b2"] * b + p["sigma"] * ei for a, b, ei in zip(x1, x2, e)]
    X = con_cte(x1, x2)
    larga = ols(y, X)
    corta = ols(y, con_cte(x1))
    suma = larga.f_test("x1 + x2 = 1")
    # Ridge en unidades estandarizadas: (R + kI)⁻¹ r, con R y r de correlaciones.
    Z = np.column_stack([x1, x2])
    Zc = Z - Z.mean(0)
    s = np.sqrt((Zc**2).sum(0))
    Rxx = (Zc / s).T @ (Zc / s)
    rxy = (Zc / s).T @ (np.array(y) - np.mean(y))
    ridge = np.linalg.solve(Rxx + p["k"] * np.eye(2), rxy) / s
    return {
        "y3": y[:3], "b": lista(larga.params), "ee": lista(larga.bse), "bCorta": lista(corta.params),
        "F": larga.fvalue, "pF": larga.f_pvalue, "Fsuma": float(np.squeeze(suma.fvalue)), "pSuma": float(suma.pvalue),
        "fiv": variance_inflation_factor(X, 1), "ridge": lista(ridge),
    }


# ---------------------------------------------------------------- heterocedasticidad
def hetero(p):
    u = generador(p["semilla"])
    x = sorted(1 + 19 * u() for _ in range(p["n"]))
    e = perturbaciones(generador(semilla_replica(p["semilla"] + 7000, PRINCIPAL)), "normal", p["n"])
    y = [p["b0"] + p["b1"] * xi + p["sigma"] * xi ** (p["h"] / 2) * ei for xi, ei in zip(x, e)]
    X = con_cte(x)
    r = ols(y, X)
    hc0 = sm.OLS(y, X).fit(cov_type="HC0")
    n = p["n"]
    c = round(n / 5)
    k = (n - c) // 2
    r1, r2 = ols(y[:k], X[:k]), ols(y[n - k:], X[n - k:])
    F = (r2.ssr / r2.df_resid) / (r1.ssr / r1.df_resid)
    lm, lm_p, _, _ = het_white(r.resid, X)
    lx = np.log(x)
    h = float(np.clip(ols(np.log(np.maximum(r.resid**2, 1e-300)), con_cte(lx)).params[1], -4, 6))
    wls = sm.WLS(y, X, weights=np.array(x) ** (-h)).fit()
    return {
        "y3": y[:3], "b": lista(r.params), "ee": lista(r.bse), "eeWhite": lista(hc0.bse),
        "gq": {"F": F, "p": float(stats.f.sf(F, r2.df_resid, r1.df_resid)), "gl1": r1.df_resid, "gl2": r2.df_resid},
        "white": {"LM": float(lm), "p": float(lm_p)},
        "mcp": {"h": h, "b": lista(wls.params), "ee": lista(wls.bse)},
    }


# ---------------------------------------------------------------- autocorrelación
def autocorrelacion(p):
    u = generador(p["semilla"])
    x = [5 + 0.2 * (t + 1) + 2 * normal(u) for t in range(p["n"])]
    eps = perturbaciones(generador(semilla_replica(p["semilla"] + 9000, PRINCIPAL)), "normal", p["n"])
    uu = []
    for t in range(p["n"]):
        uu.append(p["sigma"] * eps[0] / math.sqrt(1 - p["rho"] ** 2) if t == 0 else p["rho"] * uu[-1] + p["sigma"] * eps[t])
    y = np.array([p["b0"] + p["b1"] * xi + ui for xi, ui in zip(x, uu)])
    x = np.array(x)
    r = ols(y, con_cte(x))
    e = r.resid
    rho_hat = float(np.sum(e[1:] * e[:-1]) / np.sum(e[:-1] ** 2))
    # Breusch-Godfrey de orden 1 con el rezago inicial en 0 (n observaciones).
    aux = ols(e, con_cte(x, np.r_[0.0, e[:-1]]))
    lm = len(e) * aux.rsquared
    # Cochrane-Orcutt iterativo: se pierde la primera observación.
    rho = rho_hat
    for _ in range(200):
        ys, xs = y[1:] - rho * y[:-1], x[1:] - rho * x[:-1]
        tr = ols(ys, np.column_stack([np.full(len(xs), 1 - rho), xs]))
        res = y - tr.params[0] - tr.params[1] * x
        nuevo = float(np.sum(res[1:] * res[:-1]) / np.sum(res[:-1] ** 2))
        listo = abs(nuevo - rho) < 1e-12
        usado, rho = rho, nuevo
        if listo:
            break
    return {
        "y3": lista(y[:3]), "b": lista(r.params), "dw": float(durbin_watson(e)), "rho": rho_hat,
        "bg": {"LM": lm, "p": float(stats.chi2.sf(lm, 1))},
        "co": {"b": lista(tr.params), "ee": lista(tr.bse), "rho": rho, "usado": usado},
    }


# ---------------------------------------------------------------- variables dicótomas
def dummies(p):
    u = generador(p["semilla"] + 13000)
    n = p["n"]
    nb = min(n - 3, max(3, round(p["prop"] * n + 1e-12)))
    x = np.array([20 * u() for _ in range(n)])
    d = np.array([1.0 if i < nb else 0.0 for i in range(n)])
    e = perturbaciones(generador(semilla_replica(p["semilla"] + 15000, PRINCIPAL)), "normal", n)
    y = p["b0"] + p["d0"] * d + (p["b1"] + p["d1"] * d) * x + p["sigma"] * np.array(e)
    completo = sm.OLS(y, np.column_stack([np.ones(n), d, x, d * x])).fit()
    intercepto = ols(y, np.column_stack([np.ones(n), d, x]))
    chow = completo.f_test("x1 = 0, x3 = 0")
    sep = [ols(y[d == g], con_cte(x[d == g])).ssr for g in (0, 1)]
    agr = ols(y, con_cte(x)).ssr
    Fsep = ((agr - sum(sep)) / 2) / (sum(sep) / (n - 4))
    return {
        "y3": lista(y[:3]), "completo": {"b": lista(completo.params), "ee": lista(completo.bse)},
        "intercepto": {"b": lista(intercepto.params), "ee": lista(intercepto.bse)},
        "chow": {"F": float(np.squeeze(chow.fvalue)), "p": float(chow.pvalue), "Fseparadas": Fsep},
    }


# ---------------------------------------------------------------- variable dependiente binaria
def binaria(p):
    u = generador(p["semilla"] + 17000)
    x = np.array([10 * u() for _ in range(p["n"])])
    uy = generador(semilla_replica(p["semilla"] + 19000, PRINCIPAL))
    F = (lambda z: 1 / (1 + math.exp(-z))) if p["enlace"] == "logit" else stats.norm.cdf
    y = np.array([1.0 if uy() < F(p["b0"] + p["b1"] * xi) else 0.0 for xi in x])
    X = con_cte(x)
    lo = sm.Logit(y, X).fit(disp=0, tol=1e-12, maxiter=200)
    pr = sm.Probit(y, X).fit(disp=0, tol=1e-12, maxiter=200)
    mpl = ols(y, X)
    # Varianza del probit con la información esperada Σ φ²/[Φ(1 − Φ)]·xx′ (la que usa el motor).
    z = X @ pr.params
    w = stats.norm.pdf(z) ** 2 / (stats.norm.cdf(z) * stats.norm.sf(z))
    ee_esp = np.sqrt(np.diag(np.linalg.inv((X * w[:, None]).T @ X)))

    def resumen(m):
        return {
            "b": lista(m.params), "ee": lista(m.bse), "logL": m.llf, "logL0": m.llnull, "r2": m.prsquared,
            "LR": m.llr, "pLR": m.llr_pvalue,
            "emMedia": float(m.get_margeff(at="mean").margeff[0]),
            "emp": float(m.get_margeff(at="overall").margeff[0]),
        }

    return {
        "unos": float(y.sum()), "logit": resumen(lo), "probit": {**resumen(pr), "eeEsperada": lista(ee_esp)},
        "mpl": lista(mpl.params), "fueraMPL": int(np.sum((mpl.fittedvalues < 0) | (mpl.fittedvalues > 1))),
    }


# ---------------------------------------------------------------- casos
CASOS = {
    "simple": [
        dict(b0=10, b1=0.8, sigma=5, n=30, mx=50, sx=15, semilla=1, x0=80, nivel=0.95, b10=0.5, alfa=0.05),
        dict(b0=10, b1=0.8, sigma=10, n=20, mx=50, sx=10, semilla=1, x0=50, nivel=0.9, b10=0.5, alfa=0.05),
        dict(b0=-3, b1=1.4, sigma=12, n=120, mx=50, sx=8, semilla=37, x0=20, nivel=0.99, b10=1.0, alfa=0.1, errores="uniforme"),
        dict(b0=5, b1=-0.4, sigma=3, n=12, mx=50, sx=20, semilla=8, x0=100, nivel=0.95, b10=0.0, alfa=0.01, errores="asimetrica"),
    ],
    "formas": [
        dict(forma="loglog", a=1, b=0.6, sigma=0.15, n=60, semilla=1),
        dict(forma="loglin", a=1, b=0.08, sigma=0.1, n=60, semilla=1),
        dict(forma="linlog", a=2, b=3, sigma=0.6, n=60, semilla=1),
        dict(forma="reciproca", a=2, b=8, sigma=0.4, n=60, semilla=1),
        dict(forma="loglog", a=0.5, b=1.3, sigma=0.4, n=200, semilla=17),
    ],
    "multiple": [
        dict(b0=5, b1=1, b2=0.8, rho=0.6, sigma=3, n=50, s1=2, s2=2, semilla=1, k=0.3),
        dict(b0=5, b1=1, b2=1, rho=0.95, sigma=4, n=30, s1=2, s2=2, semilla=1, k=0.1),
        dict(b0=1, b1=0.3, b2=0.7, rho=0.5, sigma=0.5, n=30, s1=2, s2=2, semilla=1, k=0.5),
        dict(b0=-2, b1=0.5, b2=-1.2, rho=-0.7, sigma=2, n=150, s1=1.5, s2=3, semilla=23, k=1.2),
    ],
    "hetero": [
        dict(b0=5, b1=2, sigma=1, h=2, n=60, semilla=1),
        dict(b0=5, b1=2, sigma=1, h=0, n=60, semilla=4),
        dict(b0=-1, b1=0.5, sigma=0.4, h=3, n=200, semilla=29),
    ],
    "autocorrelacion": [
        dict(b0=2, b1=1, sigma=1, rho=0.7, n=50, semilla=1),
        dict(b0=2, b1=1, sigma=1, rho=-0.5, n=50, semilla=1),
        dict(b0=0, b1=2.5, sigma=3, rho=0.9, n=200, semilla=11),
    ],
    "dummies": [
        dict(b0=10, d0=5, b1=1.5, d1=0.0, sigma=4, n=60, prop=0.5, semilla=1),
        dict(b0=10, d0=5, b1=1.5, d1=0.5, sigma=4, n=60, prop=0.5, semilla=1),
        dict(b0=3, d0=-2, b1=0.8, d1=-0.3, sigma=2.5, n=150, prop=0.3, semilla=9),
    ],
    "binaria": [
        dict(b0=-4, b1=0.8, n=200, semilla=1, enlace="logit"),
        dict(b0=-4, b1=0.8, n=200, semilla=1, enlace="probit"),
        dict(b0=-1, b1=0.3, n=1000, semilla=5, enlace="logit"),
        dict(b0=2, b1=-0.6, n=120, semilla=13, enlace="probit"),
    ],
}
FUNCIONES = {"simple": simple, "formas": formas, "multiple": multiple, "hetero": hetero, "autocorrelacion": autocorrelacion, "dummies": dummies, "binaria": binaria}


def main() -> None:
    salida = {k: [{"p": p, "esperado": FUNCIONES[k](p)} for p in casos] for k, casos in CASOS.items()}
    SALIDA.write_text(json.dumps(salida, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"{sum(len(v) for v in salida.values())} casos -> {SALIDA.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
