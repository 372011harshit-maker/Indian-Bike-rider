/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "98f68b6e77d9f2aa595ffd60fc6e02d4"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7a7a5fba7d2e9fc3c847a5d686298358"
  }, {
    "url": "pwa-192x192.png",
    "revision": "291d38043ece5114149c0bb128ea76e4"
  }, {
    "url": "index.html",
    "revision": "815e5454de020b26d98be373dfc075b7"
  }, {
    "url": "icon.svg",
    "revision": "4ff55c0b617b40efa6736d36d8ec1ebc"
  }, {
    "url": "favicon.ico",
    "revision": "df61d79a9521e5a97002c5a84541110b"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "166ea828c932318a3eaf325ca18989f8"
  }, {
    "url": "src/assets/images/bike_yamaha_r1_1795854718880.jpg",
    "revision": "35cc2b2b52ce879dac1664703ee5b807"
  }, {
    "url": "src/assets/images/bike_ninja_h2r_1795853230891.jpg",
    "revision": "eabbdfeb688671d313af693ad47a75ba"
  }, {
    "url": "src/assets/images/bike_hayabusa_1300_1795853230315.jpg",
    "revision": "8c3dce0ba269acc56db675b563af804d"
  }, {
    "url": "src/assets/images/bike_duke_390_1795853231586.jpg",
    "revision": "70b2c00e349a5df5f4edd12591ba355c"
  }, {
    "url": "src/assets/images/bike_bullet_350_1795853233091.jpg",
    "revision": "4d355a3ee3bc50c88d8c36c37a057043"
  }, {
    "url": "models/yamaha-r1.glb",
    "revision": "45c69f59723068e44c12f5d1ee000e48"
  }, {
    "url": "models/suzuki-hayabusa.glb",
    "revision": "44dcd9432265880ccfef065ea99f3cfd"
  }, {
    "url": "models/royal-enfield-bullet-350.glb",
    "revision": "e045fd8a8f61d4e696b07e94e5f6692b"
  }, {
    "url": "models/ktm-duke-390.glb",
    "revision": "9079317ffb00b63cad54297930d4bc76"
  }, {
    "url": "models/kawasaki-ninja-h2r.glb",
    "revision": "66bcca536211e1968dd64ac572864d5b"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-H9qeqpn-.js",
    "revision": null
  }, {
    "url": "assets/index-DeyBJAzH.css",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129_140935_ChatGPT_10b03d82.jpg",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "166ea828c932318a3eaf325ca18989f8"
  }, {
    "url": "icon.svg",
    "revision": "4ff55c0b617b40efa6736d36d8ec1ebc"
  }, {
    "url": "pwa-192x192.png",
    "revision": "291d38043ece5114149c0bb128ea76e4"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7a7a5fba7d2e9fc3c847a5d686298358"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "98f68b6e77d9f2aa595ffd60fc6e02d4"
  }, {
    "url": "manifest.webmanifest",
    "revision": "e16b694d945d3c7360fbc3ea4fb40762"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
