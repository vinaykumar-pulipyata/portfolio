Dock icons (original SVG, 256x256, rounded tile with a white glyph):

  about.svg      About (App Store-style, replace freely)
  resume.svg     Resume
  terminal.svg   Terminal
  contact.svg    Contact
  settings.svg   Settings (opens the Shut Down menu)

To use your own artwork, replace a file here (keep the name) or change the path in
src/desktop/apps.ts. Square images with a transparent background work best.
If a file is missing the dock shows an emoji tile instead, and the boot screen reports
"loading icons ... failed", so a broken path is never silent.
