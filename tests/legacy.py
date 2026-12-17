"""Snapshot of the old, untouched guest default, with fixed week ID and date."""
from pathlib import Path
import json


def seed(page):
    snapshot = json.dumps({'climbglass_apple_v2':Path(__file__).with_suffix('.json').read_text()})
    page.add_init_script("if(self===top && location.hostname==='localhost' && !localStorage['tracker:dev:v1'])localStorage['tracker:dev:v1']="+json.dumps(snapshot))
