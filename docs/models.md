# Making a model

Both files should come from the same scene, so the platforms match.

- **Front:** facing +Z, with +Y up. That is what Blender's glTF and USD exporters write when the
  front faces -Y in Blender.
- **Size:** any. The camera adapts to it.
- **Materials:** metallic and roughness, the glTF kind. Avoid extensions, because the platforms
  support different ones.
- **Textures:** PNG or JPEG inside the file. 2048 pixels on the longest side is plenty for a card.
- **Animations** in the file are ignored.

## The surface for the name

Add a flat rectangle where the name goes, as its own object:

1. Call it `NameSurface`, or pass another name as `nameSurface`. In USD the name of the mesh or of
   the object around it both work. In glTF it has to be the node with the mesh.
2. Make it wider than tall. Letters fill about 70% of its height, and long names shrink to fit.
3. Put it slightly above the surface behind it. 0.04 mm is enough on a card.
4. Let its texture coordinates cover the whole picture once, upright.
5. Give it its own material with a transparent picture as base color, and alpha mode "blend". Any
   picture works, because the name replaces it. Metallic and roughness are kept, so set those to
   print the name in ink or in foil.

## Light

The model stands in a small photo studio with soft boxes that `StudioLight` draws in code. It is
the same on iOS and Android.
