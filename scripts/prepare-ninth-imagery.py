"""Bundle a fixed-date NASA GIBS approach mosaic; no network requests at play time."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
from PIL import Image
import io,json,hashlib
ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'output/terrain-source/gibs-2024-11-15';CACHE.mkdir(parents=True,exist_ok=True)
BASE='https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2024-11-15/250m/8'
tiles=[(row,col) for row in range(50,63) for col in range(233,243)]
def fetch(cell):
 row,col=cell;path=CACHE/f'{row}-{col}.jpg'
 if not path.exists():
  subprocess.run(['curl','-fsSL','--max-time','45','--retry','2',f'{BASE}/{row}/{col}.jpeg','-o',str(path)],check=True)
 image=Image.open(path);image.load()
 if image.size!=(512,512):raise ValueError(f'Unexpected tile dimensions: {cell}')
 return cell,image
mosaic=Image.new('RGB',(5120,6656))
with ThreadPoolExecutor(max_workers=6) as pool:
 for (row,col),image in pool.map(fetch,tiles):mosaic.paste(image,((col-233)*512,(row-50)*512))
out=ROOT/'public/ninth/textures/nepal-approach.jpg';mosaic.save(out,quality=75,optimize=True)
metadata=dict(source=BASE,date='2024-11-15',layer='MODIS_Terra_CorrectedReflectance_TrueColor',resolution='250 m tile matrix',bounds=dict(west=82.125,east=93.375,north=33.75,south=19.125),width=5120,height=6656,tiles=len(tiles),sha256=hashlib.sha256(out.read_bytes()).hexdigest())
(ROOT/'public/ninth/textures/nepal-approach.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(out.stat().st_size,metadata)
