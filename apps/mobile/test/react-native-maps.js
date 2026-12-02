// O react-native-maps é módulo nativo e não roda no Jest; aqui cada peça vira um View simples.
const React = require('react')
const { View } = require('react-native')

const stub = (name) => {
  const Component = (props) => React.createElement(View, { testID: name }, props.children)
  Component.displayName = name
  return Component
}

module.exports = {
  __esModule: true,
  default: stub('MapView'),
  Marker: stub('Marker'),
  Circle: stub('Circle'),
}
