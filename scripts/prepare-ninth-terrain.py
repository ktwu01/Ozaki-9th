import json,math,pathlib,hashlib
import numpy as np
import rasterio
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE=ROOT/'output/terrain-source'
OUTPUT=ROOT/'public/ninth/terrain';OUTPUT.mkdir(parents=True,exist_ok=True)
origin_lon,origin_lat=86.925,27.9
columns,rows=201,231
west,east,south,north=-14000,14000,-1000,22000
lon_scale=111320*math.cos(math.radians(origin_lat))
data=np.full((rows,columns),np.nan,dtype='<f4')
records=[]
for latitude in [27,28]:
 for longitude in [86,87]:
  path=SOURCE/f'n{latitude}-e{longitude:03}.tif'
  with rasterio.open(path) as ds:
   values=ds.read(1,masked=True)
   assert str(ds.crs)=='EPSG:4326'
   assert np.isfinite(values.compressed()).all()
   records.append({'tile':path.name,'sha256':hashlib.file_digest(path.open('rb'),'sha256').hexdigest(),'width':ds.width,'height':ds.height,'nodata':ds.nodata,'invalidCells':int(np.ma.getmaskarray(values).sum()),'minimum':float(values.min()),'maximum':float(values.max()),'bounds':list(ds.bounds)})
   for row in range(rows):
    z=south+(north-south)*row/(rows-1);lat=origin_lat+z/111320
    if not latitude<=lat<latitude+1:continue
    for col in range(columns):
     x=west+(east-west)*col/(columns-1);lon=origin_lon+x/lon_scale
     if not longitude<=lon<longitude+1:continue
     py,px=ds.index(lon,lat)
     assert not np.ma.getmaskarray(values)[py,px]
     data[row,col]=values[py,px]
assert np.isfinite(data).all() and data.min()>1000 and data.max()<10000
data.tofile(OUTPUT/'everest.f32')
metadata={'columns':columns,'rows':rows,'west':west,'east':east,'south':south,'north':north,'originLongitude':origin_lon,'originLatitude':origin_lat,'verticalDatum':'EGM2008','units':'metres','horizontalSource':'WGS84 geographic coordinates','sampling':'Nearest source cell, then bilinear interpolation in the game. Coarse distant backdrop only.','sourceResolution':'Approximately 30 m; shipped grid 140 m east-west and 100 m north-south.','source':'https://registry.opendata.aws/copernicus-dem/','termsAndAttribution':'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM','accessed':'2026-10-03','sourceTiles':records,'minimum':float(data.min()),'maximum':float(data.max()),'sha256':hashlib.sha256(data.tobytes()).hexdigest()}
(OUTPUT/'everest.json').write_text(json.dumps(metadata,indent=2)+'\n')
(SOURCE/'validation.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(json.dumps({'runtimeBytes':data.nbytes,'minimum':float(data.min()),'maximum':float(data.max()),'invalidSourceCells':sum(r['invalidCells'] for r in records)}))
