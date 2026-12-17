import type { Dictionary } from "./dictionaries/en";
import type { CardLabels } from "@/components/property/property-card";
import type { FilterLabels } from "@/components/property/filter-fields";

export const cardLabels = (d: Dictionary): CardLabels => ({
  demoBadge: d.properties.demoBadge,
  examplePrice: d.properties.examplePrice,
  priceForType: d.properties.priceForType,
  askingPrice: d.properties.askingPrice,
  priceFromOptions: d.properties.priceFromOptions,
  types: d.properties.types,
  condition: d.properties.condition,
  specs: d.properties.specs,
  render: d.properties.listing.renderBadge,
  facts: d.properties.cardFacts,
});

export const filterLabels = (d: Dictionary): FilterLabels => ({
  ...d.properties.filters,
  types: d.properties.types,
});
