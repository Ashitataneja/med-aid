# Med-Aid: a static web app served by nginx. No build step, no keys needed.
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/40-medaid-config.sh /docker-entrypoint.d/40-medaid-config.sh
RUN chmod +x /docker-entrypoint.d/40-medaid-config.sh
COPY index.html manifest.webmanifest sw.js config.js /usr/share/nginx/html/
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY icons /usr/share/nginx/html/icons
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost/ >/dev/null || exit 1
