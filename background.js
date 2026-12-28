"use strict";

const MENU_ID = "image-selection";

async function openMetadataWindow() {
  try {
    await browser.windows.create({
      url: ["popup/popup.html"],
      height: 500,
      width: 500,
      type: "popup",
    });
  } catch (error) {
    console.error("FirefoxIF: could not open the metadata window.", error);
  }
}

browser.runtime.onInstalled.addListener(() => {
  browser.menus.create({
    id: MENU_ID,
    title: "View image details",
    contexts: ["image"],
  });
});

browser.menus.onClicked.addListener((info) => {
  if (info.menuItemId === MENU_ID) {
    void openMetadataWindow();
  }
});
