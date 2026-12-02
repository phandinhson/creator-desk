// The creator desks this Brand Desk may ask, after the visitor agrees on a consent card.
// For local testing each desk runs on its own host name (see the README). Before going
// live, replace these with the desks' https addresses and rebuild.
export const CREATORS = Object.freeze([
  {
    id: "hoc-cung-son",
    name: "Học Cùng Sơn – AI & Công Nghệ",
    niche: "AI tools and tech tips for Vietnamese beginners",
    language: "Vietnamese",
    audience: "Mostly Vietnam, mostly men 25-34",
    page: "http://localhost:8090/",
    network: "http://localhost:8090/hoc_cung_son_desk",
    tool: "hoc_cung_son_desk",
  },
  {
    id: "simply-scripture",
    name: "Simply Scripture",
    niche: "Plain-English Bible explainers",
    language: "English",
    audience: "Mostly United States, mostly adults 65+",
    page: "http://[::1]:8091/",
    network: "http://[::1]:8091/simply_scripture_desk",
    tool: "simply_scripture_desk",
  },
]);
