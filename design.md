# Design: NoKlu Bharat Yatra

The locked system. New pages share it. Change it on purpose; the file is the rule.

**The idea:** you are driving behind the auto. Everything on the page is made from three real things: the painted auto, the checker from the logo artwork, and the packs.

## System
- Genre: playful
- Shape of the first page: Catalogue
- Theme: brand
- Axes: mint / rounded display / pink. Posture: Poster

## Tokens
`src/styles/tokens.css` is the source of truth. The roles:

| Role | Token |
| --- | --- |
| Grounds | `mint`, `sky`, `cobalt`, `white` |
| Headlines | `cobalt` on mint and sky, `white` on cobalt |
| Reading text | `ink` |
| The auto and the one main button | `rani` |
| One flavour only | `pulp`, `currant`, `lychee-soft`, each with its own dark for the words |
| Display face | Modak (`font-display`) |
| Everything else | Anek Latin (`font-body`) |
| Corners | `rounded-cell` for panels and photos, `rounded-control` for things you press |

## Controls
- Primary: `rani`, `rounded-control`, 52 px. One a screen
- Secondary: `white` fill, same corners and height
- On a flavour band, the button is the flavour's own dark. No pink there

## Honesty
- Sample content carries the dashed "Sample" tag, once in each part
- What nobody has confirmed gets a designed "coming soon", in the same materials as the real thing

## Motion
- Things move like what they are: the auto drives and hops, the plate swings on its chains, a pouch wobbles like jelly
- Brisk. One entrance, on the hero. Everything else answers a person: the auto on the map can be driven, dragged and honked, the paintwork comes closer, the game plays in the page
- Sound only ever follows a press: the horn
- One thing never stops: the checker behind the hero is live jelly (vgpu). Same artwork, same colours. It sways a little, bulges under the pointer and shakes at a tap or the horn. It pauses off screen
- Under reduced motion everything is simply in place

## Not here
- Generated art, drawn stickers, comic lettering, kraft or cream paper, outlines with hard shadows
- Labels above headings, tracked capitals, cards inside cards, gradients
- Facts, prices, routes or rewards nobody has confirmed
