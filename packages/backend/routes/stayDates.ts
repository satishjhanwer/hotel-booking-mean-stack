import Joi from "joi";

const bothDates = "Choose both a check-in and a check-out date";

// Date rules shared by searching and booking
const stayDates = {
  checkInDate: Joi.date().custom((value: Date, helpers) =>
    // 36 hours, because "today" west of UTC can still be yesterday here
    value.getTime() < Date.now() - 36 * 60 * 60 * 1000 ? helpers.message({ custom: "Check-in cannot be in the past" }) : value
  ),
  checkOutDate: Joi.date()
    .greater(Joi.ref("checkInDate"))
    .messages({ "date.greater": "Check-out must be after check-in", "any.ref": bothDates }),
};

export { bothDates, stayDates };
