<script lang="ts">
  function contour(i: number, right: boolean) {
    const pts = []
    for (let j = 0; j <= 160; j++) {
      const a = (Math.PI * 2 * j) / 160
      const r = 24 + i * 10 + Math.sin(3 * a + i * 0.035) * i * 1.7 + Math.cos(5 * a) * i * 0.7
      const x =
        (right ? 1440 : 0) + (right ? -1 : 1) * (62 + r * Math.cos(a) * 0.94 + Math.sin(a) * r * 0.25)
      const y = (right ? 355 : 245) + r * Math.sin(a) * 0.79 + Math.sin(2 * a) * r * 0.2
      pts.push(x.toFixed(1) + ',' + y.toFixed(1))
    }
    return 'M' + pts.join('L') + 'Z'
  }
</script>

<svg aria-hidden="true" viewBox="0 0 1440 620" preserveAspectRatio="none">
  {#each [false, true] as side}
    {#each Array(49) as _, i}<path d={contour(i, side)} opacity={i % 5 === 0 ? 0.34 : 0.18} />{/each}
  {/each}
  <g opacity=".8" stroke-dasharray="5 6" stroke-width="1.5">
    <path d="M-5 400L104 322 210 357 311 217 422 242" />
    <path d="M1020 340L1145 307 1240 180 1342 251 1450 132" />
  </g>
  {#each [[104, 322], [210, 357], [311, 217], [1145, 307], [1240, 180], [1342, 251]] as p}
    <circle cx={p[0]} cy={p[1]} r="9" fill="var(--bg)" /><circle
      cx={p[0]}
      cy={p[1]}
      r="3"
      fill="currentColor"
    />
  {/each}
</svg>

<style>
  svg {
    position: absolute;
    pointer-events: none;
    width: 100%;
    height: 660px;
    left: 0;
    top: 54px;
    color: var(--accent);
    fill: none;
    stroke: currentColor;
    stroke-width: 0.8;
    mask-image:
      linear-gradient(transparent, #000 24%, #000 62%, transparent),
      linear-gradient(90deg, #000, transparent 30%, transparent 70%, #000);
    mask-composite: intersect;
  }
  @media (max-width: 1100px) {
    svg {
      opacity: 0.45;
    }
  }
  @media (max-width: 700px) {
    svg {
      height: 320px;
      opacity: 0.32;
    }
  }
</style>
