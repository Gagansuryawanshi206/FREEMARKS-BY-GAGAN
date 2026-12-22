// Reusable Skeleton Loader Component
window.UI = window.UI || {};

window.UI.Skeleton = {
  cards(count = 3) {
    return Array.from({ length: count })
      .map(
        () => `
        <div class="ui-card p-5 stack-3">
          <div class="flex items-center justify-between">
            <div class="ui-skeleton" style="height:20px;width:72px;"></div>
            <div class="ui-skeleton rounded-full" style="height:20px;width:88px;"></div>
          </div>
          <div class="ui-skeleton" style="height:22px;width:75%;"></div>
          <div class="ui-skeleton" style="height:14px;width:100%;"></div>
          <div class="flex gap-2 pt-2">
            <div class="ui-skeleton flex-1" style="height:34px;"></div>
            <div class="ui-skeleton flex-1" style="height:34px;"></div>
          </div>
        </div>
      `
      )
      .join("");
  }
};
