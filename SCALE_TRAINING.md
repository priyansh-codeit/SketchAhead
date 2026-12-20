# SketchAhead: classical ML scale-up

Only Decision Tree, Bagging and Gradient Boosting are used. The eight existing game categories are retained for compatibility. Google Quick Draw (CC BY 4.0) is the source: https://github.com/googlecreativelab/quickdraw-dataset.

Run from repository root with Python and Node installed:

```sh
pip install -r requirements.txt
python download_quickdraw.py --per-class 10000
python train.py --data quickdraw_data
npm test
node build.js
```

The target is 80,000 original drawings, split 70/15/15 before generating four drawing prefixes per sketch. Training selects the winner using validation macro F1 averaged across prefixes; test results are held out. The existing JavaScript parity assertion must pass before deployment. Do not publish the regenerated model until tests and gameplay checks pass. Raw data is excluded from Git. The current committed model and results are legacy artifacts until training completes. No new accuracy claims are made.

For a smoke run use --per-class 100 and a separate output directory. Do not publish smoke-run artifacts.
