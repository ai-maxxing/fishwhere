'use client';

import WaterWorld, { type WaterWorldProps } from './water-world';
import AbyssWater, { abyssBackdrop } from './abyss-water';

export default function Abyss(props: WaterWorldProps) {
  return <WaterWorld {...props} name="Abyss" theme="abyss" renderScene={motion => (
    <div className="abyss-stage" aria-hidden="true">
      <img className="abyss-backdrop" src={abyssBackdrop} alt="" width="1672" height="941" fetchPriority="high" />
      <AbyssWater {...motion} />
    </div>
  )} />;
}
