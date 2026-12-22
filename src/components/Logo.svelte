<script lang="ts">
  // The icon of the app: masts on the horizon, the yellow one is the problem sighted
  let { size = 30 }: { size?: number } = $props()
</script>

<svg width={size} height={size} viewBox="0 0 256 256" aria-hidden="true">
  <rect x="8" y="8" width="240" height="240" rx="54" fill="#10303A" />
  <path d="M8 156 H248 V194 A54 54 0 0 1 194 248 H62 A54 54 0 0 1 8 194 Z" fill="#0A222A" />
  <rect x="50" y="112" width="36" height="40" rx="5" fill="#5E918B" />
  <rect x="110" y="52" width="36" height="100" rx="5" fill="#F2B544" />
  <rect x="170" y="104" width="36" height="48" rx="5" fill="#5E918B" />
  <rect x="32" y="148" width="192" height="12" rx="6" fill="#9CC3BE" />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
