#!/usr/bin/env python3
"""Hent daglige seNorge-data til Visit. Én oppdatering per kart, ikke per besøk."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from zoneinfo import ZoneInfo

OSLO = ZoneInfo("Europe/Oslo")
UTC = dt.timezone.utc
OUT = Path(__file__).resolve().parents[1] / "public/assets/snokart/grid.json"
POINTS = [(x,y) for x in range(-2000,14000,1000) for y in range(6722000,6735000,1000)]
THEMES = {"sd":"cm","sdfsw":"cm","sdfsw7d":"cm","swepr":"%","lwc":"%"}
N = 16
STATION = "SN50310"
ANCHOR = {"station":STATION,"alt":500,"x":3000,"y":6729000,"lat":60.3983,"lon":5.9728,"source":"MET / Frost (Yr)"}
MONTHS = ("januar","februar","mars","april","mai","juni","juli","august","september","oktober","november","desember")

def finite(v):
    return isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v)

def read_json(url):
    request = urllib.request.Request(url,headers={"User-Agent":"VisitKvamskogen-snokart/1.0 (https://visitkvamskogen.no/snokart/)"})
    with urllib.request.urlopen(request,timeout=30) as response:
        return json.load(response)

def validate_series(j,x,y,theme,start,end):
    if (j["Theme"],j["Unit"],j["TimeResolution"],j["X"],j["Y"]) != (theme,THEMES[theme],1440,x+500,y+500):
        raise ValueError("Feil kilde, koordinat, enhet eller tidsoppløsning")
    for k,d in (("StartDate",start),("EndDate",end)):
        if dt.datetime.strptime(j[k].split()[0],"%d.%m.%Y").date()!=d:
            raise ValueError("Feil dato fra NVE")
    if len(j["Data"])!=N or not finite(j["Altitude"]):
        raise ValueError("Ufullstendig tidsserie")
    nd=j["NoDataValue"]
    return j["Altitude"],[v if finite(v) and 0<=v<nd and (theme!="lwc" or v<=9.9) else None for v in j["Data"]]

def fetch_series(x,y,theme,start,end):
    url=f"https://gts.nve.no/api/GridTimeSeries/{x+500}/{y+500}/{start}/{end}/{theme}.json"
    for attempt in range(3):
        try:
            return validate_series(read_json(url),x,y,theme,start,end)
        except Exception:
            if attempt==2: raise
            time.sleep(1+attempt*2)

def observation(payload, now):
    # A forecast or anonymous estimate must never replace a Frost observation.
    v=payload.get("malt_cm"); ts=payload.get("malt_tid")
    if payload.get("frost_id")!=STATION or payload.get("moh")!=500 or not finite(v) or v<0 or not ts:
        return None
    try:
        stamp=dt.datetime.fromisoformat(ts.replace("Z","+00:00"))
        if stamp.tzinfo is None or stamp>now: return None
    except (TypeError,ValueError): return None
    local=stamp.astimezone(OSLO)
    return dict(ANCHOR,cm=v,measuredAt=stamp.astimezone(UTC).isoformat(), localDate=local.date().isoformat(),
                localLabel=f"{local.day}. {MONTHS[local.month-1]} kl. {local:%H.%M}", checkedAt=now.isoformat())

def validate_snapshot(data):
    cells=data["cells"]
    if len(cells)!=len(POINTS) or {(c["x"],c["y"]) for c in cells}!=set(POINTS):
        raise ValueError("Kartdekningen er ikke komplett")
    date=dt.date.fromisoformat(data["date"])
    if dt.date.fromisoformat(data["start"])!=date-dt.timedelta(days=7) or dt.date.fromisoformat(data["forecastEnd"])!=date+dt.timedelta(days=8):
        raise ValueError("Ugyldig tidsrom")
    for c in cells:
        if len(c["values"])!=N or set(c["detail"])!=set(THEMES)-{"sd"} or any(len(v)!=N for v in c["detail"].values()):
            raise ValueError("Ugyldige felt")
        for t,l in (("sd",c["values"]),*c["detail"].items()):
            if any(v is not None and (not finite(v) or v<0 or (t=="lwc" and v>9.9)) for v in l):
                raise ValueError("Ugyldig verdi")
        if not finite(c["alt"]) or len(c["polygon"])!=4:raise ValueError("Ugyldig geometri")
    count=sum(c["values"][7] is not None for c in cells)
    if count < .95*len(cells): raise ValueError("For få gyldige snødybder; behold forrige kart")
    return count

def refresh(old):
    now=dt.datetime.now(UTC); date=now.astimezone(OSLO).date()
    start=date-dt.timedelta(days=7);end=date+dt.timedelta(days=8)
    old_cells={(c["x"],c["y"]):c for c in old["cells"]}
    result={p:{} for p in POINTS}
    errors=[]
    with ThreadPoolExecutor(max_workers=8) as pool:
        future={pool.submit(fetch_series,x,y,t,start,end):(x,y,t) for x,y in POINTS for t in THEMES}
        for i,f in enumerate(as_completed(future),1):
            x,y,t=future[f]
            try: result[x,y][t]=f.result()
            except Exception as e:errors.append((x,y,t,str(e)))
            if i%100==0: print(f"{i}/{len(future)}",flush=True)
    if errors: raise RuntimeError(f"{len(errors)} kildefeil; behold forrige kart: {errors[:4]}")
    cells=[]
    for x,y in POINTS:
        r=result[x,y];alt,depth=r["sd"]
        if any(a!=alt for a,_ in r.values()):raise ValueError("Ulik rutehøyde fra NVE")
        cells.append({"x":x,"y":y,"polygon":old_cells[x,y]["polygon"],"alt":alt,"values":depth,
                      "detail":{t:v for t,(_,v) in r.items() if t!="sd"}})
    try:
        obs=observation(read_json("https://blirdetfint.no/ver/api/snodybde/kvamskogen"),dt.datetime.now(UTC))
    except Exception as e:
        print("Frost utilgjengelig:",e);obs=None
    if not obs and old.get("observation",{}):
        prev=old["observation"]
        if prev.get("station")==STATION and finite(prev.get("cm")) and prev["cm"]>=0:
            obs=prev.copy()
    stamp=dt.datetime.now(UTC).isoformat()
    new={"start":start.isoformat(),"date":date.isoformat(),"forecastEnd":end.isoformat(),"retrieved":stamp,
         "cells":cells,"observation":obs,"detailThemes":{k:v for k,v in THEMES.items() if k!="sd"},"detailRetrieved":stamp}
    print("Gyldige ruter:",validate_snapshot(new),"/",len(cells))
    return new

def atomic_write(data):
    fd,p=tempfile.mkstemp(prefix="snokart-",suffix=".json",dir=OUT.parent)
    try:
        with os.fdopen(fd,"w",encoding="utf-8") as f:
            json.dump(data,f,ensure_ascii=False,separators=(",",":"));f.write("\n")
        os.chmod(p,0o644);os.replace(p,OUT)
    finally:
        if os.path.exists(p):os.unlink(p)

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--check",action="store_true");args=parser.parse_args()
    old=json.loads(OUT.read_text())
    print("Kontroll:",validate_snapshot(old),"ruter")
    if not args.check:atomic_write(refresh(old))

if __name__=="__main__":main()
