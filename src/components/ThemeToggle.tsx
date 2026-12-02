import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHtmlDark } from "@/hooks/useHtmlDark";

export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const isDark = useHtmlDark();

  const toggleTheme = () => {
    const newIsDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", newIsDark);
    // Picking the phone's own theme means "follow the phone" again, so nothing is stored.
    if (newIsDark === !!window.matchMedia?.("(prefers-color-scheme: dark)").matches) localStorage.removeItem("theme");
    else localStorage.setItem("theme", newIsDark ? "dark" : "light");
    // Let the theme script in index.html re-apply, so the status bar colour follows the pick too.
    window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
  };

  return (
    <Button
      variant="ghost"
      size={showLabel ? "sm" : "icon"}
      onClick={toggleTheme}
      className={showLabel ? "gap-2" : ""}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4" />
          {showLabel && <span>Light mode</span>}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4" />
          {showLabel && <span>Dark mode</span>}
        </>
      )}
    </Button>
  );
}
