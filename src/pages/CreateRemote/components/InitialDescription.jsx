import "./InitialDescription.css";

const MAX_LENGTH = 100;

const InitialDescription = ({ description, setDescription }) => {
  return (
    <div className="description">
      <h4>Initial Description</h4>

      <textarea
        className="initial-desc"
        value={description}
        onChange={(e) => setDescription(e.target.value.slice(0, MAX_LENGTH))}
        maxLength={MAX_LENGTH}
        placeholder="Enter the initial description..."
      />
      <p className="initial-desc-counter">
        {description.length}/{MAX_LENGTH}
      </p>
    </div>
  );
};

export default InitialDescription;
