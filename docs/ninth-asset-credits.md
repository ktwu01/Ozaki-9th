# Asset credits

Earth land and ocean: NASA Earth Observatory, Reto Stöckli (NASA/GSFC), Blue Marble Next Generation, July 2004. [Source map](https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73751/world.topo.bathy.200407.3x5400x2700.jpg).

Earth clouds: NASA Earth Observatory, Reto Stöckli (NASA/GSFC), Blue Marble cloud composite. [Source TIFF](https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57747/cloud_combined_8192.tif). Converted to grayscale JPEG for the game. The land and cloud mosaics do not represent simultaneous observations. [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

Distant Himalayan terrain uses resampled Copernicus DEM GLO-30 elevation around Everest. The playable corridor is authored and blended into the measured backdrop. Source tile hashes, height ranges, coordinate bounds and EGM2008 vertical datum are recorded in `public/ninth/terrain/everest.json`. [Dataset](https://registry.opendata.aws/copernicus-dem/) · [License and attribution requirements](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). Complete distribution attribution remains part of the release review.

The suit, airlock, wing panels, skis, props, atmospheric scattering and sound beds are project authored. Blender geometry source is `scripts/build-ninth-assets.py` and `assets/ninth/ninth.blend`. Research photography is not included in the game bundle.

The eight guidance calls currently use temporary macOS synthesized voices; approved recordings remain a release requirement. Asset source URLs and hashes are listed in `public/ninth/assets.json`.

The Nepal approach additionally uses a geographic crop of NASA’s 21600 × 10800 July 2004 surface map: 65–105° E, 10–45° N. It supplies finer land detail as the orbital camera descends.

The opening uses NASA astronaut photograph ISS064-E-005209, November 20, 2020, showing Earth above cloudy Western Australia: `textures/earth-horizon.jpg`. [Source and credit](https://www.nasa.gov/image-article/earths-limb-or-horizon/).

The opening summarizes the fictional Ozaki trials from *Point Break* (2015). [Production notes and trial names](https://www.girl.com.au/teresa-palmer-point-break.htm).
