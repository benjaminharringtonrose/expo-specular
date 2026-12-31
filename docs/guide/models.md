# Making a model

Every model is two files: a `.usdz` for iOS and a `.glb` for Android. SceneKit can't open glTF and
Filament can't open USDZ. Make both from the same scene, so the platforms match, and give them the
same name, so each platform only bundles its own.

This page uses [Blender](https://www.blender.org/), which is free and writes both. The steps were
checked with Blender 4.5.

## Start from a model

You can make one yourself, or open one in Blender with **File › Import**. Good places to look are
[Poly Haven](https://polyhaven.com/models) and [Sketchfab](https://sketchfab.com/). Check the license
before you put a model in your app.

What the library expects:

- **Front:** facing you in Blender's front view (numpad 1), with +Z up.
- **Size:** any. The camera adapts to it.
- **Materials:** a Principled BSDF with a base color, metallic and roughness. Skip special effects such
  as clearcoat, because the platforms support different ones.
- **Textures:** PNG or JPEG. 2048 pixels on the longest side is plenty.
- **Animations** in the file are ignored. Use [your own motion](./motion) instead.

## Add a part for a label

A [label](./labels) needs a flat rectangle with its own name.

1. Add one with **Add › Mesh › Plane**, and turn it 90° around X so it faces the front.
2. Scale it to the size of the text. Make it wider than tall.
3. Press **Ctrl+A** and choose **Rotation & Scale**. If you skip this, the text comes out stretched.
4. Move it slightly in front of the surface behind it. On a real-size card, 0.04 mm is enough.
5. Double-click it in the Outliner and give it a name, such as `PlayerNumber`. That is the key in
   `labels`.

![Blender with a blue block. A flat rectangle on its front is selected, and is called PlayerNumber in the Outliner](/images/blender-part.webp)

Then give it a material that is invisible until a label fills it:

1. In the Shading workspace, add an **Image Texture** node and press **New**. Turn **Alpha** on, and
   set the color to black with an alpha of 0.
2. Connect its **Color** to **Base Color**, and its **Alpha** to **Alpha**. The second one matters:
   without it, Android shows a plain block.

![Blender's shader editor. The Color and Alpha outputs of an image go to Base Color and Alpha of the Principled BSDF](/images/blender-material.webp)

Metallic and roughness still count, so set those to print in ink or in foil. Labels can share one
material. A plane from Blender already has the right texture coordinates: they cover the picture once,
upright.

## Export

**For Android**, choose **File › Export › glTF 2.0** with the format **glTF Binary (.glb)**. The other
settings can stay as they are. If your model uses modifiers, turn on **Data › Mesh › Apply
Modifiers**.

**For iOS**, choose **File › Export › Universal Scene Description** and:

- end the file name with `.usdz`
- turn on **Convert Orientation**, and keep **-Z** forward and **Y** up. It's off by default, and
  without it the model lies on its back.

![Blender's USD export settings with Convert Orientation turned on](/images/blender-usd.webp)

Lights and cameras in the file are ignored, so you can leave those settings on.

## Check it

- On a Mac, select the `.usdz` in Finder and press Space.
- Drop the `.glb` on the [glTF Viewer](https://gltf-viewer.donmccurdy.com/).
- Then show both in your app with `onError` set, and compare the platforms.

## Light

The model stands in a small photo studio with soft boxes. The light is the same on iOS and Android and
can't be changed. Shiny materials reflect the soft boxes, and rough ones look evenly lit.

## Without Blender

The models in the example app come from
[scripts](https://github.com/benjaminharringtonrose/expo-specular/tree/main/scripts/models) that write
both files. That's handy when you want to change a model by changing a number.
