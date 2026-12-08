export type AccountActionState = {
  status: "idle" | "error";
  message: "deleteAccountFailed" | "deleteAccountOwnerBlocked" | "";
};
