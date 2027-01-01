/** What opens a page is a link: the menu, the arrows and the lessons of the Library. Everything else is a button. */
export const roleOf = (name: string | RegExp) =>
  /^\W*(Today|Library|Settings|Back to .+|Open (?!the Library).+)\W*$/i.test(typeof name === "string" ? name : name.source) ? "link" : "button";
