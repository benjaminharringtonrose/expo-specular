# Labels

Labels put live text on the model, such as a name on a card or a number on a shirt.

<Clip name="labels" label="A name on a card that changes while it is typed" />

```tsx
<SpecularView
  model={card}
  labels={{
    CardholderName: { text: name },
    Expiry: { text: '12/29', textAlign: 'right' },
  }}
/>
```

## How a label finds its place

The place is part of the model file. The label only brings the text.

The example card has two invisible rectangles, just above its surface. Whoever made the model gave each
one a name:

![The front of the card, with a rectangle called CardholderName at the bottom left and one called Expiry next to the card number](/images/card-parts.webp)

The key in `labels` is that name. For `Expiry: { text: '12/29' }`, the library looks for the part
called `Expiry`, draws the text as a picture in its shape, and puts the picture on it. The text is
part of the model from then on, so it turns, tilts and catches the light with it.

| In the model file | In `labels` |
| --- | --- |
| Position, angle and size | The text |
| How it reflects light, such as ink or foil | Color, font and letter spacing |
| | Alignment inside the rectangle |

The names can be anything, but they have to match exactly, including capital letters. If there is no
such part, `onError` says `The model has no part called "expiry" to put a label on.`

To move a label, move its rectangle in the model. [Making a model](./models#add-a-part-for-a-label)
shows how to add one. A model from the internet won't have any until you do.

## Fields

| Field | Type | Default | |
| --- | --- | --- | --- |
| `text` | `string` | | Fills about 70% of the height of the part. Long texts shrink to fit. An empty text hides the part. |
| `color` | `ColorValue` | white | |
| `fontFamily` | `string` | system font | A font the app has loaded, for example with `expo-font`. |
| `letterSpacing` | `number` | `0.08` | A fraction of the font size. |
| `textAlign` | `'left' \| 'center' \| 'right'` | `'left'` | |

A label is one line of text. Parts without a label look the way they do in the file.

## Screen readers

Screen readers read all the texts on the model. Set `accessibilityLabel` to say something else, such as
`Your debit card, ending in 4242`.
