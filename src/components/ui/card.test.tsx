import { describe, it, expect } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { CardContent, CardHeader } from "./card"

const classes = (el: React.ReactElement) => /class="([^"]*)"/.exec(renderToStaticMarkup(el))![1].split(" ")

describe("card padding", () => {
  it("keeps the default padding when the page sets none", () => {
    expect(classes(<CardContent />)).toEqual(["p-3", "pt-0", "sm:p-4", "sm:pt-0", "md:p-6", "md:pt-0"])
  })

  it("lets a page's own padding win at every width", () => {
    const c = classes(<CardContent className="p-6 text-center" />)
    expect(c).not.toContain("md:pt-0")
    expect(c).not.toContain("sm:pt-0")
    expect(c).toEqual(expect.arrayContaining(["p-6", "sm:p-6", "md:p-6", "text-center"]))
  })

  it("carries a page's sm padding up to md", () => {
    const c = classes(<CardContent className="px-5 py-6 sm:px-8 sm:py-8" />)
    expect(c).toEqual(expect.arrayContaining(["md:px-8", "md:py-8"]))
    expect(c).not.toContain("md:pt-0")
  })

  it("keeps the default side padding when a page only sets the top", () => {
    const c = classes(<CardContent className="pt-6" />)
    expect(c).toEqual(expect.arrayContaining(["p-3", "pt-6", "sm:p-4", "sm:pt-6", "md:p-6", "md:pt-6"]))
  })

  it("does the same for headers", () => {
    const c = classes(<CardHeader className="pb-2" />)
    expect(c).toEqual(expect.arrayContaining(["sm:pb-2", "md:pb-2"]))
  })

  it("ignores classes that only start with p", () => {
    expect(classes(<CardContent className="prose place-items-center pointer-events-none" />)).toContain("md:pt-0")
  })
})
