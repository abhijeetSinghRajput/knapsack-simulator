import React from "react";
import { Button } from "./components/ui/button";
import { ThemeProvider } from "./components/ui/ThemeProvider";
import { ModeToggle } from "./components/ui/ModeToggle";
import KnapsackSimulator from "./components/ui/KnapsackSimulator";

const App = () => {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <div className="p-4">
        <ModeToggle/>
        <KnapsackSimulator/>
      </div>
    </ThemeProvider>
  );
};

export default App;