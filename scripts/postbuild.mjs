// Static hosts without rewrite rules (GitHub Pages) serve 404.html for deep links.
import { copyFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
