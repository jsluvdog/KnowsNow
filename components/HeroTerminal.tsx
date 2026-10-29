"use client";

import { useCallback, useState } from "react";
import { Greeting } from "./Greeting";
import { TerminalSearch } from "./TerminalSearch";

// The green terminal beside the character: the greeting types itself, then the search
// prompt appears under it.
export function HeroTerminal() {
  const [greeted, setGreeted] = useState(false);
  const onDone = useCallback(() => setGreeted(true), []);
  return (
    <>
      <Greeting onDone={onDone} />
      <TerminalSearch visible={greeted} />
    </>
  );
}
