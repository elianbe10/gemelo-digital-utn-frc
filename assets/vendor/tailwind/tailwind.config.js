// Config para regenerar simulador_2d_jc.css (Tailwind v3, mismo motor que el Play CDN).
// Desde la raíz del repo:
//   npx tailwindcss@3.4.17 -c assets/vendor/tailwind/tailwind.config.js -i assets/vendor/tailwind/input.css -o assets/vendor/tailwind/simulador_2d_jc.css --minify
module.exports = {
  content: ['./modulos/estacionamiento/simulador_2d_jc.html'],
  theme: { extend: {} },
  plugins: [],
};
