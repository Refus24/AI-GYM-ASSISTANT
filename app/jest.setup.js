jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-secure-store', () => {
  const items = {};
  return {
    getItemAsync: async (key) => items[key] ?? null,
    setItemAsync: async (key, value) => {
      items[key] = value;
    },
    deleteItemAsync: async (key) => {
      delete items[key];
    },
  };
});
