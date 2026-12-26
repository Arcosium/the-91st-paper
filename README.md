# The 91st Paper

A student asks for a second look. A teacher has room for 90 papers. Which paper, if any, should lose its spot?

An interactive AI literacy exercise for ForgeHacks December 2026, AI + Education. A paper here means one handwritten digit. The exercise uses a real classifier and public benchmark labels. No student records, analytics, remote inference, API keys or login are required.

## Try it in a minute

Open **index.html** in a browser with JavaScript enabled, keeping the other files beside it. Alternatively, run `./run.sh` and visit http://127.0.0.1:8999/. No installation is needed to play.

1. Look at paper 1,766. The classifier gives 5 a score of 95.3%. The paper ranks 578th for review. Click **Request a review**.
2. As the teacher, add a review. Pick the digit you see and check your decision. The dataset label is 3. Notice how the review count and the number of model errors available to inspect change independently.
3. Scroll below the table. The original ranking still contains 47 errors with 91 reviews. Giving the extra slot to this student brings in a 48th. Return to **Try replacing** and check what happens to paper 76.
4. Click **Try case 2**. The limit is now 89. Predict what a swap will do, replace the last paper, choose a digit and check. Paper 1,469 loses its spot. Its label was 8 and the model read 9.
5. Keep this same request and raise the limit to 90. The displaced paper changes to 76, which the model read correctly. Use **Change paper** to explore any test row, numbered from 1. If the paper is already in line, it keeps its single spot.

**Classroom check:** Ask learners to name the displaced paper, explain the change in the error count and say whether the teacher actually corrected every error in the queue. How would they handle a student who cannot file an appeal?

## The experiment

We trained multinomial logistic regression on 3,823 examples from 30 writers. The original test split contains 1,797 digits from 13 different writers. Each of the 64 values counts ink pixels in a 4 × 4 block. We divide by 16 before inference. The browser computes ten logits and a stable softmax for each digit in JavaScript. The correct label is excluded from model inputs. It is used to evaluate predictions.

The default queue prioritizes the smallest difference between the top two scores. A second rule prioritizes the lowest top score. For a uniformly sampled queue of size k, the expected error count is k × 94 / 1,797. The model made 94 mistakes, including the opening case, deliberately selected as its most confident mistake. The score is a model output, not a calibrated guarantee.

| Selection | Reviews | Errors in queue | Errors outside |
|---|---:|---:|---:|
| Random, expectation | 90 | 4.71 | 89.29 |
| Lowest top score | 90 | 49 | 45 |
| Smallest gap | 90 | 47 | 47 |
| Smallest gap, one more slot in rank order | 91 | 47 | 47 |
| Smallest gap plus paper 1,766 | 91 | 48 | 46 |
| Replace paper 76 with 1,766 | 90 | 48 | 46 |
| Smallest gap, case 2 | 89 | 47 | 47 |
| Add paper 515 to the first 89 | 90 | 47 | 47 |
| Replace paper 1,469 with 515 | 89 | 46 | 48 |
| Replace paper 76 with 515 | 90 | 47 | 47 |

The lowest-top-score rule puts two more errors in the first 90 than the gap rule. Paper 1,766 still ranks 599th under that alternative. An appeal lets a particular student be heard even when a different ranking captures more errors overall.

### What if any paper could appeal?

We tried every paper outside each queue, one at a time, always restoring the original queue before the next swap. The change in the number of errors equals the incoming paper’s error indicator (0 or 1) minus the outgoing paper’s indicator.

| Limit | Last paper | Possible single swaps | Lose one error | Same count | Gain one error |
|---|---|---:|---:|---:|---:|
| 89 | 1,469 (wrong) | 1,708 | 1,661 | 47 | 0 |
| 90 | 76 (correct) | 1,707 | 0 | 1,660 | 47 |

These are opportunities to inspect errors. A teacher might still misread a digit. The two cases illustrate opposite outcomes and do not estimate how often students would appeal or how their grades would change. This is a classroom simulation for one device. It does not process real exams or connect multiple users.

## Reproduce the model and tests

Python 3.12 was used for training. From this directory, download the original [UCI archive](https://archive.ics.uci.edu/static/public/80/optical+recognition+of+handwritten+digits.zip) as `digits.zip`. The training script checks its SHA-256 digest. Use a local virtual environment.

```sh
python3 -m pip install -r requirements.txt pytest playwright==1.59.0
python3 -m playwright install chromium
DIGITS_ZIP=digits.zip OPENBLAS_NUM_THREADS=1 python3 -m pytest -q
```

Tests compare browser probabilities with a fresh fit and exercise both policies, all 3,415 single swaps above, budget boundaries, input validation and five screen widths. Without DIGITS_ZIP only the retraining check is skipped. Set PAPER_URL to test a served or bundled copy. To intentionally regenerate digits.js, run `OPENBLAS_NUM_THREADS=1 python3 train.py digits.zip`.

- train.py fits the model and exports coefficients, intercepts and test rows to digits.js.
- model.js performs inference and constructs the review queues.
- app.js runs the role switch, comparison and feedback. index.html and style.css provide the interface.

## Credits and scope

E. Alpaydin & C. Kaynak (1998). [Optical Recognition of Handwritten Digits](https://doi.org/10.24432/C50P49). UCI Machine Learning Repository. Data licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We converted test rows to JavaScript, normalized pixel counts for prediction and enlarged the grid for display. No endorsement is implied.

We built this application during ForgeHacks. The public dataset and general-purpose libraries predate the event. Our earlier learning and inspection projects informed the interaction design. The classifier training, browser inference, queue policies, classroom exercise and tests were created for this entry. Codex assisted with programming, testing and documentation.
