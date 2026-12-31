# Making a model

Both files should come from the same scene, so the platforms match.

- **Front:** facing +Z, with +Y up. That is what Blender's glTF and USD exporters write when the
  front faces -Y in Blender.
- **Size:** any. The camera adapts to it.
- **Materials:** metallic and roughness, the glTF kind. Avoid extensions, because the platforms
  support different ones.
- **Textures:** PNG or JPEG inside the file. 2048 pixels on the longest side is plenty for a card.
- **Animations** in the file are ignored.

## Parts for labels

Add a flat rectangle for every text, as its own object:

1. Give it a name, such as `Expiry`. That is the key in `labels`. In USD the name of the mesh or of
   the object around it both work. In glTF it has to be the node with the mesh.
2. Make it wider than tall. Letters fill about 70% of its height, and long texts shrink to fit.
3. Put it slightly above the surface behind it. 0.04 mm is enough on a card.
4. Let its texture coordinates cover the whole picture once, upright.
5. Give it a material with a transparent picture as base color, and alpha mode "blend". The label
   replaces the picture, and without a label the part stays invisible. Metallic and roughness are
   kept, so set those to print in ink or in foil. Labels can share one material.
   On Android, a label on a part that isn't "blend" shows as a plain block.

## Light

The model stands in a small photo studio with soft boxes that `StudioLight` draws in code. It is
the same on iOS and Android.
