# Surge Lab — Interactive ML & Math Explainer

An interactive, visual, and mathematical guide to the **Ride-Hailing Surge Pricing** machine learning project.

## What's Inside
- **Live 3-Model Simulator (`index.html`, `app.js`)**: Adjust ride requests ($D$), available drivers ($S$), temperature ($T_{^\circ\text{C}}$), rain ($\{0,1\}$), and day of week—or click a preset scenario—to see real-time predictions and response curves for:
  1. **Linear Regression** (Ordinary Least Squares)
  2. **Decision Tree Regressor** (`max_depth=8`, `min_samples_leaf=20`)
  3. **Support Vector Regression (RBF Kernel)** (`StandardScaler` pipeline, $C=1$, $\varepsilon=0.02$, $\gamma=\text{scale}$)
- **Feature Engineering & KaTeX Math**: Exact formulas for all 6 features ($r = D/S$, $\text{rain}$, $T_{^\circ\text{C}} = T_K - 273.15$, $\ln(1+D)$, $\ln(1+S)$, $\mathbb{1}[\text{day} \ge 5]$) and an interactive $\ln(1+x)$ compression graph.
- **Chronological Evaluation**: 80/20 unique-timestamp split timeline and rendered formulas for MAE, RMSE, $R^2$, and 5% Tolerance Accuracy.

## Run Locally
```bash
python3 -m http.server 8000
```
Then open `http://localhost:8000` in your browser.
