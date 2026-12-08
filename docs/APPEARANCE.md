# Appearance and Theme

In JARVIS, choose **Settings → Appearance and Theme**. Pick Stark Gold, Arc Reactor Blue, Crimson Red, Emerald Green, Amethyst Purple, or Ghost White. The preset changes the four colors and keeps your display and sound adjustments. Use the individual color pickers to create a custom palette. The dashboard, orb, waveforms, and menus update immediately. The settings orb previews changes while you adjust them.

- **Glow intensity** affects the orb, waveform, and button halo. **Animation speed** and **Particle density** control the orb. Set speed to zero to pause it or density to zero to hide its particles. JARVIS also respects Performance mode and the device’s Reduce Motion setting.
- **Dashboard transparency** adjusts the dashboard surfaces. The hero keeps enough background for the orb and its controls to remain readable.
- **Font size** scales interface text. **Interface sound effects** are off by default. Tap **Preview sound** to hear the tone. Work Mode stays quiet.
- **Reset appearance** restores Stark Gold and the default sliders and sound preference.

## Synchronize appearance across devices

Appearance changes save in the current browser immediately. To share them with your iPhone and iPad, use the same JARVIS account on both devices. The [existing live setup](PHASE_2_SETUP.md) is required. In Safari, open your Supabase project and choose **SQL Editor → New query**. Copy the [appearance migration](https://github.com/Zakkhfrye/Jarvis/blob/main/supabase/migrations/202612080003_appearance.sql) from GitHub’s **Raw** view into the editor and tap **Run**. No new Vercel variables are needed.

After applying it, sign in on both devices. The appearance status in Settings confirms cloud sync. Changes on another device are loaded when JARVIS regains focus or during its next eight-second refresh. If you customize offline, the preference syncs when your signed-in connection returns.
