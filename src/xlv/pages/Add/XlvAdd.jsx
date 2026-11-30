import { useState } from "react";
import "./XlvAdd.css";

const initialFormData = {
  dateOfRequest: new Date().toISOString().split("T")[0],
  p25Uid: "",
  requestorEmail: "",
  requestor: "",
  agencyName: "",
  agencyDepartment: "",
  deviceType: "",
  phoneModel: "",
  agencyOwnedSmartphone: "",
  radioPersonality: "",
  lteProvider: "",
  region: "",
  personality: "",
  comments: "",
};

export default function XlvAdd() {
  // Form data
  const [formData, setFormData] = useState(initialFormData);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [errors, setErrors] = useState({});

  // TODO(XLV API): Replace this temporary agency/personality data
  // with the agency and personality lists retrieved from the XLV API.
  const agencyPersonalities = {
    "Agency 1": ["Agency1-BeOn", "Agency1-Dispatch"],
    "Agency 2": ["Agency2-BeOn", "Agency2-Dispatch"],
    "Agency 3": ["Agency3-BeOn", "Agency3-Dispatch"],
  };

  // Update a field in the form
  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
    setErrors((previousErrors) => {
      const updatedErrors = { ...previousErrors };
      delete updatedErrors.agencyName;
      return updatedErrors;
    });
  }

  // Handle agency selection
  function handleAgencyChange(event) {
    const agency = event.target.value;

    setFormData((previousData) => ({
      ...previousData,
      agencyName: agency,
      personality: "",
    }));

    setErrors((previousErrors) => ({
      ...previousErrors,
      agencyName: "",
    }));
  }

  // Handle form submission
  function handleSubmit(event) {
    event.preventDefault();

    // Check all required fields
    const newErrors = {};

    if (!formData.dateOfRequest) {
      newErrors.dateOfRequest = "Date of Request is required.";
    }

    if (!formData.p25Uid.trim()) {
      newErrors.p25Uid = "P25 UID is required.";
    }

    if (!formData.requestorEmail.trim()) {
      newErrors.requestorEmail = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.requestorEmail)) {
      newErrors.requestorEmail = "Enter a valid email address.";
    }

    if (!formData.requestor.trim()) {
      newErrors.requestor = "Requestor is required.";
    }

    if (!formData.agencyName) {
      newErrors.agencyName = "Agency Name is required.";
    }

    if (!formData.agencyDepartment.trim()) {
      newErrors.agencyDepartment = "Agency Department is required.";
    }

    if (!formData.deviceType) {
      newErrors.deviceType = "Please select a device type.";
    }

    if (!formData.region) {
      newErrors.region = "Region is required.";
    }

    if (!formData.personality) {
      newErrors.personality = "BeOn Personality is required.";
    }

    // Display all errors at once
    setErrors(newErrors);

    // Stop submission if any errors were found
    if (Object.keys(newErrors).length > 0) {
      return;
    }

    // TODO(XLV API): Replace this development submission with the XLV API request.
    console.log("XLV Add Request:", formData);

    // Reset all form fields
    setFormData(initialFormData);

    // Clear any previous errors
    setErrors({});

    // Display the confirmation popup
    setShowConfirmation(true);
  }

  return (
    <div className="xlv-add">
      <div className="xlv-add-header">
        <h1>Add Device Request</h1>
        <p>Enter the information below to submit a new device request.</p>
      </div>

      <form className="xlv-add-form" onSubmit={handleSubmit} noValidate>
        {/* VALIDATION ERRORS */}
        {Object.keys(errors).length > 0 && (
          <div className="xlv-error-summary">
            <h3>Please correct the following:</h3>

            <ul>
              {Object.values(errors).map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}
        {/* USER INFORMATION */}
        <section className="xlv-form-section">
          <h2>User Information</h2>

          <div className="xlv-form-grid">
            <div className="xlv-form-group">
              <label htmlFor="dateOfRequest">Date of Request</label>
              <input
                type="date"
                id="dateOfRequest"
                name="dateOfRequest"
                value={formData.dateOfRequest}
                onChange={handleChange}
                className={errors.dateOfRequest ? "xlv-field-error" : ""}
                required
              />
            </div>

            <div className="xlv-form-group">
              <label htmlFor="p25Uid">P25 UID</label>
              <input
                type="text"
                id="p25Uid"
                name="p25Uid"
                value={formData.p25Uid}
                onChange={handleChange}
                placeholder="Enter P25 UID"
                className={errors.p25Uid ? "xlv-field-error" : ""}
                required
              />
            </div>

            <div className="xlv-form-group">
              <label htmlFor="requestorEmail">Requestor Email Address</label>
              <input
                type="email"
                id="requestorEmail"
                name="requestorEmail"
                value={formData.requestorEmail}
                onChange={handleChange}
                placeholder="Enter email address"
                className={errors.requestorEmail ? "xlv-field-error" : ""}
                required
              />
            </div>

            <div className="xlv-form-group">
              <label htmlFor="requestor">Requestor</label>
              <input
                type="text"
                id="requestor"
                name="requestor"
                value={formData.requestor}
                onChange={handleChange}
                placeholder="Enter requestor name"
                className={errors.requestor ? "xlv-field-error" : ""}
                required
              />
            </div>

            <div className="xlv-form-group">
              {/* TODO(XLV API): Populate the Agency Name dropdown using agency data from the XLV API. */}
              <label htmlFor="agencyName">Agency Name</label>
              <select
                id="agencyName"
                name="agencyName"
                value={formData.agencyName}
                onChange={handleAgencyChange}
                className={errors.agencyName ? "xlv-field-error" : ""}
                required
              >
                <option value="">Select an agency</option>
                {Object.keys(agencyPersonalities).map((agency) => (
                  <option key={agency} value={agency}>
                    {agency}
                  </option>
                ))}
              </select>
            </div>

            <div className="xlv-form-group">
              <label htmlFor="agencyDepartment">Agency Department</label>
              <input
                type="text"
                id="agencyDepartment"
                name="agencyDepartment"
                value={formData.agencyDepartment}
                onChange={handleChange}
                placeholder="Enter department"
                className={errors.agencyDepartment ? "xlv-field-error" : ""}
                required
              />
            </div>
          </div>
        </section>

        {/* DEVICE INFORMATION */}
        <section className="xlv-form-section">
          <h2>Device Information</h2>

          <div className="xlv-form-group">
            <label>Is the device a:</label>

            <div
              className={`xlv-radio-group ${
                errors.deviceType ? "xlv-radio-error" : ""
              }`}
            >
              {["Phone", "Portable", "Mobile"].map((type) => (
                <label key={type} className="xlv-radio-option">
                  <input
                    type="radio"
                    name="deviceType"
                    value={type}
                    checked={formData.deviceType === type}
                    onChange={handleChange}
                    required
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          <div className="xlv-form-grid">
            <div className="xlv-form-group">
              <label htmlFor="phoneModel">Phone Model</label>
              <input
                type="text"
                id="phoneModel"
                name="phoneModel"
                value={formData.phoneModel}
                onChange={handleChange}
                placeholder="Enter phone model"
              />
            </div>

            <div className="xlv-form-group">
              <label>Agency Owned Smartphone?</label>

              <div className="xlv-radio-group">
                {["Yes", "No"].map((answer) => (
                  <label key={answer} className="xlv-radio-option">
                    <input
                      type="radio"
                      name="agencyOwnedSmartphone"
                      value={answer}
                      checked={formData.agencyOwnedSmartphone === answer}
                      onChange={handleChange}
                    />
                    {answer}
                  </label>
                ))}
              </div>
            </div>

            <div className="xlv-form-group">
              <label htmlFor="radioPersonality">Radio Personality</label>
              <input
                type="text"
                id="radioPersonality"
                name="radioPersonality"
                value={formData.radioPersonality}
                onChange={handleChange}
                placeholder="Enter radio personality"
              />
            </div>

            <div className="xlv-form-group">
              {/* TODO(XLV API): Confirm whether LTE Provider options should come from the API or remain predefined. */}
              <label htmlFor="lteProvider">LTE Provider</label>
              <select
                id="lteProvider"
                name="lteProvider"
                value={formData.lteProvider}
                onChange={handleChange}
              >
                <option value="">Select LTE provider</option>
                <option value="AT&T">AT&T</option>
                <option value="T-Mobile">T-Mobile</option>
                <option value="Verizon">Verizon</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
        </section>

        {/* BEON SERVICE */}
        <section className="xlv-form-section">
          <h2>BeOn Service</h2>

          <div className="xlv-form-grid">
            <div className="xlv-form-group">
              <label htmlFor="region">Region of Operation</label>
              <select
                id="region"
                name="region"
                value={formData.region}
                onChange={handleChange}
                className={errors.region ? "xlv-field-error" : ""}
                required
              >
                <option value="">Select a region</option>
                <option value="MIA/LKW">MIA/LKW</option>
                <option value="ORL/JAX">ORL/JAX</option>
                <option value="TAM/FTM">TAM/FTM</option>
                <option value="TAL/PEN">TAL/PEN</option>
              </select>
            </div>

            <div className="xlv-form-group">
              {/* TODO(XLV API): Load personalities from the XLV API based on the selected agency. */}
              <label htmlFor="personality">BeOn Personality</label>
              <select
                id="personality"
                name="personality"
                value={formData.personality}
                onChange={handleChange}
                className={errors.personality ? "xlv-field-error" : ""}
                disabled={!formData.agencyName}
                required
              >
                <option value="">Select a personality</option>
                {(agencyPersonalities[formData.agencyName] || []).map(
                  (personality) => (
                    <option key={personality} value={personality}>
                      {personality}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="xlv-form-group">
            <label htmlFor="comments">Additional Comments</label>
            <textarea
              id="comments"
              name="comments"
              value={formData.comments}
              onChange={handleChange}
              placeholder="Enter any additional comments..."
              rows="4"
            />
          </div>
        </section>

        <div className="xlv-form-actions">
          <button type="submit" className="xlv-submit-button">
            Submit Request
          </button>
        </div>
      </form>

      {/* SUBMISSION CONFIRMATION POPUP */}
      {showConfirmation && (
        <div className="xlv-confirmation-overlay">
          <div className="xlv-confirmation-popup">
            <h2>Submitted!</h2>

            <p>
              Your request has been submitted successfully and is being
              processed.
            </p>

            <button type="button" onClick={() => setShowConfirmation(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
