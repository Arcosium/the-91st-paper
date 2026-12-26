"""Rebuild the offline model and test rows from the original UCI split."""
import hashlib
import json
from pathlib import Path
import sys
from zipfile import ZipFile

import numpy as np
from sklearn.linear_model import LogisticRegression

SHA = "0d7b054fea010270e9b3f06411c654c5e59547732ad626381980baffe0a23fb0"


def fit(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError("Unexpected UCI archive. Check the source and version.")
    with ZipFile(path) as archive:
        train, test = [np.loadtxt(archive.open("optdigits." + ext), delimiter=",", dtype=int)
                       for ext in ("tra", "tes")]
    assert train.shape == (3823, 65) and test.shape == (1797, 65)
    model = LogisticRegression(max_iter=1000).fit(train[:, :-1] / 16, train[:, -1])
    scores = model.predict_proba(test[:, :-1] / 16)
    wrong = scores.argmax(axis=1) != test[:, -1]
    assert wrong.sum() == 94 and np.argmax(scores.max(axis=1) * wrong) == 1765
    return dict(weights=model.coef_.tolist(), bias=model.intercept_.tolist(),
                rows=test.tolist()), scores


if __name__ == "__main__":
    data, _ = fit(Path(sys.argv[1]))
    Path(__file__).with_name("digits.js").write_text(
        "const digits = " + json.dumps(data, separators=(",", ":")) + ";\n")
