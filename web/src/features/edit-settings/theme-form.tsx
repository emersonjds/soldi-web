"use client";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { chooseTheme, THEME_LABEL, THEMES, useTheme } from "@/shared/lib/theme";

/** Picking one applies it. */
export const ThemeForm = () => (
  <RadioGroup value={useTheme()} onValueChange={chooseTheme} aria-label="Tema do app" className="gap-2">
    {THEMES.map((theme) => (
      <label
        key={theme}
        htmlFor={`theme-${theme}`}
        className="bg-muted has-data-[state=checked]:ring-primary flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-base has-data-[state=checked]:ring-2"
      >
        <RadioGroupItem
          id={`theme-${theme}`}
          value={theme}
          aria-labelledby={`theme-${theme}-label`}
          aria-describedby={theme === "auto" ? "theme-auto-hint" : undefined}
        />
        <span className="flex min-w-0 flex-col">
          <span id={`theme-${theme}-label`} className="font-semibold">
            {THEME_LABEL[theme]}
          </span>
          {theme === "auto" && (
            <span id="theme-auto-hint" className="text-muted-foreground text-sm">
              Segue o seu aparelho
            </span>
          )}
        </span>
      </label>
    ))}
  </RadioGroup>
);
