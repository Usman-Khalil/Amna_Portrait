// Central configuration for the image -> ASCII pipeline.
export default {
  photo: 'assets/photo.jpg',      // source image
  rotate: 90,                     // degrees clockwise (the source photo is sideways)
  crop: { left: 250, top: 0, width: 900, height: 720 }, // applied AFTER rotation
  cols: 260,                      // characters per row (more = sharper, heavier)
  cellAspect: 0.5,                // character width / height
  output: 'data/portrait.json',
  ramp: " .'`:;-~=+*#%@"          // light -> dense
};
