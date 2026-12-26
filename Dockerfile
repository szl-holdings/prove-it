FROM nginx:alpine
COPY default.conf /etc/nginx/conf.d/default.conf
COPY index.html style-core.css style-components.css vcore.js vpre.js vbind.js vsig.js vlegs.js vlegs-l5.js vlegs-l4.js vlesig.js vstate.js verifier.js article12-core.js article12-profile.js article12.js app-core.js app-render.js app-tour-steps-1.js app-tour-steps-2.js app-tour.js app-sandbox.js app-boot.js sw.js style.css szl-space-hologram.css szl-space-hologram.js /usr/share/nginx/html/
COPY fixtures/valid_bundle.json fixtures/tampered_bundle.json fixtures/missing_evidence_bundle.json fixtures/malformed_bundle.json /usr/share/nginx/html/fixtures/
EXPOSE 7860
CMD ["nginx", "-g", "daemon off;"]

# Runtime identity: GET /api/build-info (szl.build-info/v1), observed from SZL_GIT_SHA.
ENV SZL_SERVICE_NAME=prove-it
COPY 40-szl-build-info.sh /docker-entrypoint.d/40-szl-build-info.sh
RUN chmod 0755 /docker-entrypoint.d/40-szl-build-info.sh
