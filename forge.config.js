module.exports = {
  packagerConfig: {
    asar: true,
    name: 'Watermark Pro',
    executableName: 'watermark-pro',
    icon: './assets/icon',
    osxSign: false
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
        name: 'Watermark Pro'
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
