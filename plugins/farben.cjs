// Android-Dialoge (Uhrzeit, Datum, Rückfragen) in den Farben der App. Immer hell, weil auch die App nur hell ist.
const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

const AKZENT = '#4B2A55'; // wie colors.accent in src/ui/parts.tsx

module.exports = (config) =>
  withAndroidStyles(config, (c) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    for (const name of ['colorPrimary', 'colorAccent']) {
      c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, { add: true, parent, name, value: AKZENT });
    }
    for (const style of c.modResults.resources.style) {
      if (style.$.name === 'AppTheme') style.$.parent = 'Theme.AppCompat.Light.NoActionBar';
    }
    return c;
  });
