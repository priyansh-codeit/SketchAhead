# SketchAhead

**Can you recognise a sketch before a machine does?** One player draws, up to five friends guess and a trained gradient boosting classifier competes against them. Rewind a drawing in the lab, remove a stroke or inspect the three algorithms on exactly the same input.

[Watch the 44-second walkthrough](https://raw.githubusercontent.com/priyansh-codeit/SketchAhead/main/SketchAhead_Demo.mp4) · [Read the PDF report](SketchAhead_Report.pdf) · [Download the offline build](https://github.com/priyansh-codeit/SketchAhead/raw/refs/heads/main/index.html) · [Implementation and game rules](IMPLEMENTATION.md)

![Glass koi formed from electric-blue ink, the original SketchAhead menu artwork](midnight.webp)

## Launch the online game

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/priyansh-codeit/SketchAhead)

The button starts deployment. After the service is live, use its HTTPS address as the game link. A single Node process serves the frontend, API, private game rooms, report and video. A static host can run the offline activities only.

1. Sign in to Render, connect this repository and review the settings from [render.yaml](render.yaml). Use a **Web Service** with a single instance. The blueprint requests the free plan. Confirm availability and costs before proceeding.
2. If configuring manually, choose Node, branch `main`, repository root, build command `npm test`, start command `npm start` and health check path `/health`. No external database or API keys are needed.
3. Wait until the service is live. Open `/health` and check for `{"ok":true,"winner":"boost"}`. Open the root page and choose **Play with friends**. Create a room with a nickname. Open the invite on a second device, join under a different name and finish a round.
4. Check `/report.pdf`, `/demo.mp4` and the **Sketch lab**. Add the verified live address to the GitHub About website field and the top of this README before submitting. The deployment shortcut is not the live game URL.

Free instances can sleep when idle. Open the site before the presentation and allow time for the service to wake up. Restarting the process clears active rooms.

## Try it locally

Install Node.js 22 or 24. The game server uses only Node’s standard library. From the repository root run

```sh
npm test
npm start
```

Open [localhost:3000](http://localhost:3000). Use a second browser profile or private window to join another seat. To play without a server, save `index.html` and open it in a browser. **Local duo**, **Daily challenge** and the full model lab work from this file. Online invites require the server.

If port 3000 is already in use, stop the other local server before starting SketchAhead. Keep the terminal running while playing online; closing it stops the server.

## Where to find the assignment

| Requirement | Demonstration |
| --- | --- |
| Decision tree | **How it works → One tree** follows each learned threshold and highlights the region being measured when relevant |
| Bagging | **Bagging** shows 31 individual predictions and explains averaging |
| Boosting | **Boosting** shows the 45 accumulated rounds and the change in raw score |
| Model comparison | **Results** compares four amounts of visible ink and shows an eight-class confusion matrix |
| Why this model? | **Why this model?** explains selection, limits and the disappearing-stroke experiment |
| Run on training examples | **Sketch lab → Seen in training** rescoring uses actual training drawings. The default held-out gallery uses different drawings |
| Report and video | [PDF](SketchAhead_Report.pdf) and [MP4](SketchAhead_Demo.mp4). The animated walkthrough uses simulated players, real sample strokes and real classifier outputs |

## Measured results

We split 1,600 drawings into 1,120 training, 240 validation and 240 test drawings before generating partial examples. Each split contains equal numbers of the eight objects. Scores below are from [results.json](results.json).

| Classifier | Validation mean macro F1 | Test mean macro F1 | Complete test drawings correct | Complete test accuracy |
| --- | ---: | ---: | ---: | ---: |
| Decision tree | 0.532 | 0.515 | 145 / 240 | 60.4% |
| Bagging | 0.682 | 0.647 | 181 / 240 | 75.4% |
| **Gradient boosting** | **0.700** | **0.663** | **192 / 240** | **80.0%** |

The selection rule gives equal weight to 25%, 50%, 75% and 100% of the drawn path. Gradient boosting led on validation. Bagging was stronger at the first test checkpoint. Model scores describe relative preferences among eight categories. They do not measure the chance that a specific user will win.

**A one-minute demonstration.** Open Sketch lab and press Replay on the first cat. At 25% the top label is fish. At 50% it is cat. At 100%, remove the orange outline. The top label changes to sun. Restore it and open How it works to inspect the tree path, bagged members and boosting rounds.

## Reproduce the experiment

The game ships with trained artifacts, so training is optional. To regenerate them, use Python 3.12 and Node on PATH. From the root, in a fresh virtual environment, run

Create the virtual environment with `python -m venv .venv`, then activate it using `.venv\Scripts\activate` on Windows Command Prompt or `source .venv/bin/activate` on macOS/Linux.

```sh
python -m pip install -r requirements.txt
python train.py
npm test
```

Training uses seed 42 and regenerates the model files, results, split manifest and sample catalogue. The export test checks all three JavaScript classifiers against scikit-learn on all 6,400 views. To regenerate the report for this release, install `reportlab==4.4.10` and `fonttools==4.61.1` and run `python report.py`. If you change the experiment, review the case study and written conclusions before publishing new results.

## Attribution

The drawing data is adapted from Google’s [Quick, Draw! dataset](https://github.com/googlecreativelab/quickdraw-dataset), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via a [pinned public subset](https://github.com/dhanoosh2410/FYP-25-S3-11_Picteractive_SourceCode/tree/726abaf834838c6b0807f29688e09f6e36409e96/server/data/sketches/train). We used 200 examples from each of eight files, removed nonessential metadata, converted coordinate arrays into ordered point pairs and generated path prefixes. Font licenses for DM Sans, DM Mono and Space Grotesk are in `fonts/`. The glass-koi artwork was generated for this project.

Project by Priyansh Yadav.
