/** Every state the briefs ask for. The viewer lists them and /states/<part>/<state> shows one alone. */
export const catalogue = [
  {
    id: "progress", title: "Progress bar",
    states: [
      { id: "soon", label: "Not confirmed yet", note: "What the live site shows until NoKlu shares a count" },
      { id: "start", label: "Start", note: "Zero pre-orders, every milestone ahead" },
      { id: "partway", label: "Partway", note: "Three milestones hit, 1,000 is the target" },
      { id: "hit", label: "Milestone hit", note: "The moment order 1,000 lands" },
      { id: "done", label: "All done", note: "Every milestone hit" },
      { id: "live", label: "Try it live", note: "Add orders and watch a milestone fall" },
    ],
  },
  {
    id: "route", title: "Route map",
    states: [
      { id: "soon", label: "Not confirmed yet", note: "What the live site shows until the cities are final" },
      { id: "waiting", label: "Before it leaves", note: "Cities are up, the auto has not set off" },
      { id: "start", label: "Day one", note: "The auto is in Jammu, everything is ahead" },
      { id: "partway", label: "On the road", note: "Visited, current and upcoming cities, and the next stop" },
      { id: "end", label: "Journey's end", note: "Kanyakumari, with no next city" },
      { id: "live", label: "Try it live", note: "Drive the auto from city to city" },
    ],
  },
  {
    id: "cards", title: "Product cards",
    states: [
      { id: "soon", label: "Not confirmed yet", note: "What the live site shows until the price is confirmed" },
      { id: "default", label: "Default", note: "Pouch, name, price, pre-order button" },
      { id: "opened", label: "Opened", note: "Taste, ingredients and pack size" },
      { id: "added", label: "Added to cart", note: "One box in the cart" },
      { id: "sold-out", label: "Sold out", note: "Nothing left to order" },
    ],
  },
  {
    id: "dares", title: "Dare box",
    states: [
      { id: "closed", label: "Not open yet", note: "What the live site shows until NoKlu takes dares" },
      { id: "locked", label: "Locked", note: "Before you have ordered" },
      { id: "verify", label: "Verify", note: "Order number and phone number" },
      { id: "write", label: "Write", note: "One line, 80 characters" },
      { id: "sent", label: "Sent", note: "Waiting for review" },
      { id: "picked", label: "Picked", note: "A dare that made it" },
      { id: "wall", label: "Dare wall", note: "Approved dares, and what they became" },
      { id: "empty", label: "Empty wall", note: "Before the first dare is approved" },
    ],
  },
  {
    id: "more", title: "Postcards and FAQs",
    states: [
      { id: "postcards", label: "Postcards", note: "Updates from the road, newest first" },
      { id: "no-postcards", label: "No postcards yet", note: "Before the crew posts anything" },
      { id: "faq", label: "FAQs", note: "Answered, and waiting for NoKlu" },
    ],
  },
] as const;

export type PartId = (typeof catalogue)[number]["id"];
