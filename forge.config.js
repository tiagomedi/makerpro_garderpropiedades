module.exports = {
  packagerConfig: {
    asar: {
      unpack: '{**/node_modules/sharp/**,**/node_modules/@img/**,**/*.node}'
    },
    name: 'Maker Pro',
    executableName: 'watermark-pro',
    icon: './assets/icon',
    osxSign: false,
    extraResource: ['icon-garden.png']
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin']
    },
    {
      name: '@electron-forge/maker-dmg',
      config: {
        format: 'ULFO',
        name: 'Maker Pro'
      }
    }
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {}
    }
  ]
};
