export interface IQuery  {
    page?: string;
    limit?: string;
    search?: string;
    role?: string;
    status?: string;

    searchTerm?: string
    sortOrder?: string
    sortBy?: string

    //any other filter fields can be added here
    [key: string]: any
}