"""Quick local test without starting the server:  python try_it.py path/to/image.jpg"""
import json
import sys

from analyzer import analyze_image

if len(sys.argv) < 2:
    sys.exit("Usage: python try_it.py <image path>")

result = analyze_image(sys.argv[1], include_ela=False)
print(json.dumps(result, indent=2))
