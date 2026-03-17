import mongoose from "mongoose";

const paginationModel = mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  title: {
    type: String,
    index: true,
  },
  description: {
    type: String,
  },
  phone: {
    type: String,
  },
  photo: {
    type: [String],
  }
  ,
  price: {
    type: Number,
  },
  distance: {
    type: String,
  },

}, {
  timestamps: true
});

paginationModel.index({ price: 1 });




const PaginationModel = mongoose.model("Pagination", paginationModel);



export default PaginationModel;
