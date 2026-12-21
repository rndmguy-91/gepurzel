import { describe, expect, it } from 'vitest';
import {
  BreadIcon,
  CarrotIcon,
  CheeseIcon,
  GameControllerIcon,
  GrainsIcon,
  IceCreamIcon,
  PopsicleIcon,
  SnowflakeIcon,
  ToothIcon,
} from '@phosphor-icons/react';
import { articleIcon } from './articleIcons';

describe('articleIcon', () => {
  it('findet passende Icons, auch mit Umlauten und Zusätzen', () => {
    expect(articleIcon('Möhren')).toBe(CarrotIcon);
    expect(articleIcon('Vollkornbrot')).toBe(BreadIcon);
    expect(articleIcon('Käseaufschnitt')).toBe(CheeseIcon);
    expect(articleIcon('Spielekonsole')).toBe(GameControllerIcon);
    expect(articleIcon('Basmatireis')).toBe(GrainsIcon);
  });

  it('verwechselt Eis, Reis und Tiefkühlware nicht', () => {
    expect(articleIcon('Eis')).toBe(IceCreamIcon);
    expect(articleIcon('Eis am Stiel')).toBe(PopsicleIcon);
    expect(articleIcon('TK-Pizza')).toBe(SnowflakeIcon);
    expect(articleIcon('Eisbergsalat')).not.toBe(IceCreamIcon);
    expect(articleIcon('Zahnpasta')).toBe(ToothIcon);
  });

  it('zeigt bei Fehltreffern lieber den Anfangsbuchstaben', () => {
    expect(articleIcon('Weintrauben')).toBeUndefined();
    expect(articleIcon('Schweinefilet')).toBeUndefined();
    expect(articleIcon('Preiselbeeren')).toBeUndefined();
    expect(articleIcon('Äpfel')).toBeUndefined();
  });
});
