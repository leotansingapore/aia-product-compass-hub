import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHtmlDark } from "@/hooks/useHtmlDark";

export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const isDark = useHtmlDark();

  const toggleTheme = () => {
    const newIsDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", newIsDark);
    localStorage.setItem("theme", newIsDark ? "dark" : "light");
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
