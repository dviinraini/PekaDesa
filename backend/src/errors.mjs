export class AppErors extends Error {
    constructor(message, status = 500, type = "INTERNAL_SERVER_ERROR", details = null) {
        super(message);
        this.status = status;
        this.type = type;
        this.details = details;
        this.operational = true;
    }
}
