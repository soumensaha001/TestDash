from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List
import uuid, datetime

app = FastAPI(
    title="Bookstore API",
    description="A sample bookstore REST API for testing purposes",
    version="1.0.0"
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ---- In-memory stores ----
BOOKS = {}
AUTHORS = {}
ORDERS = {}

# Fixed seed IDs — predictable so test generator can reference them
SEED_AUTHOR_ORWELL  = "author-orwell"
SEED_AUTHOR_ROWLING = "author-rowling"
SEED_BOOK_1984      = "book-1984"
SEED_BOOK_FARM      = "book-animal-farm"
SEED_BOOK_POTTER    = "book-harry-potter"
SEED_ORDER_1        = "order-test-1"

# ---- Seed data ----
def seed():
    AUTHORS[SEED_AUTHOR_ORWELL]  = {"id": SEED_AUTHOR_ORWELL,  "name": "George Orwell",  "bio": "English novelist", "birth_year": 1903}
    AUTHORS[SEED_AUTHOR_ROWLING] = {"id": SEED_AUTHOR_ROWLING, "name": "J.K. Rowling",   "bio": "British author",  "birth_year": 1965}

    BOOKS[SEED_BOOK_1984]   = {"id": SEED_BOOK_1984,   "title": "1984",         "author_id": SEED_AUTHOR_ORWELL,  "genre": "dystopia", "price": 9.99,  "stock": 50,  "isbn": "978-0451524935"}
    BOOKS[SEED_BOOK_FARM]   = {"id": SEED_BOOK_FARM,   "title": "Animal Farm",  "author_id": SEED_AUTHOR_ORWELL,  "genre": "satire",   "price": 7.99,  "stock": 30,  "isbn": "978-0451526342"}
    BOOKS[SEED_BOOK_POTTER] = {"id": SEED_BOOK_POTTER, "title": "Harry Potter", "author_id": SEED_AUTHOR_ROWLING, "genre": "fantasy",  "price": 14.99, "stock": 100, "isbn": "978-0439708180"}

    ORDERS[SEED_ORDER_1] = {
        "id": SEED_ORDER_1, "customer_email": "test@example.com",
        "items": [{"book_id": SEED_BOOK_1984, "quantity": 2, "price": 9.99}, {"book_id": SEED_BOOK_POTTER, "quantity": 1, "price": 14.99}],
        "total": 34.97, "status": "confirmed",
        "created_at": datetime.datetime.utcnow().isoformat()
    }

seed()

# ---- Schemas ----
class BookCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    author_id: str
    genre: str = Field(..., min_length=1)
    price: float = Field(..., gt=0, le=9999)
    stock: int = Field(..., ge=0)
    isbn: Optional[str] = None

class BookUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    genre: Optional[str] = None
    price: Optional[float] = Field(None, gt=0, le=9999)
    stock: Optional[int] = Field(None, ge=0)

class AuthorCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    bio: Optional[str] = None
    birth_year: Optional[int] = Field(None, ge=1000, le=2024)

class OrderItemCreate(BaseModel):
    book_id: str
    quantity: int = Field(..., ge=1, le=100)

class OrderCreate(BaseModel):
    customer_email: str = Field(..., min_length=5)
    items: List[OrderItemCreate] = Field(..., min_items=1)

# ---- Books ----
@app.get("/books", tags=["books"], summary="List all books")
def list_books():
    return {"books": list(BOOKS.values()), "total": len(BOOKS)}

@app.post("/books", tags=["books"], status_code=201, summary="Create a new book")
def create_book(book: BookCreate):
    if book.author_id not in AUTHORS:
        raise HTTPException(status_code=404, detail="Author not found")
    book_id = str(uuid.uuid4())
    record = {"id": book_id, **book.dict()}
    BOOKS[book_id] = record
    return record

@app.get("/books/search", tags=["books"], summary="Search books")
def search_books(
    q: Optional[str] = Query(None, description="Text search in title"),
    genre: Optional[str] = Query(None),
    min_price: Optional[float] = Query(None, ge=0, alias="minPrice"),
    max_price: Optional[float] = Query(None, ge=0, alias="maxPrice")
):
    results = list(BOOKS.values())
    if q:
        results = [b for b in results if q.lower() in b["title"].lower()]
    if genre:
        results = [b for b in results if b["genre"] == genre]
    if min_price is not None:
        results = [b for b in results if b["price"] >= min_price]
    if max_price is not None:
        results = [b for b in results if b["price"] <= max_price]
    return {"books": results, "total": len(results)}

@app.get("/books/{book_id}", tags=["books"], summary="Get a book by ID")
def get_book(book_id: str):
    book = BOOKS.get(book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return book

@app.put("/books/{book_id}", tags=["books"], summary="Update a book")
def update_book(book_id: str, updates: BookUpdate):
    book = BOOKS.get(book_id)
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    for k, v in updates.dict(exclude_none=True).items():
        book[k] = v
    return book

@app.delete("/books/{book_id}", tags=["books"], status_code=204, summary="Delete a book")
def delete_book(book_id: str):
    if book_id not in BOOKS:
        raise HTTPException(status_code=404, detail="Book not found")
    del BOOKS[book_id]
    return None

# ---- Authors ----
@app.get("/authors", tags=["authors"], summary="List all authors")
def list_authors():
    return {"authors": list(AUTHORS.values()), "total": len(AUTHORS)}

@app.post("/authors", tags=["authors"], status_code=201, summary="Create an author")
def create_author(author: AuthorCreate):
    author_id = str(uuid.uuid4())
    record = {"id": author_id, **author.dict()}
    AUTHORS[author_id] = record
    return record

@app.get("/authors/{author_id}", tags=["authors"], summary="Get an author by ID")
def get_author(author_id: str):
    author = AUTHORS.get(author_id)
    if not author:
        raise HTTPException(status_code=404, detail="Author not found")
    return author

@app.get("/authors/{author_id}/books", tags=["authors"], summary="Get books by author")
def get_author_books(author_id: str):
    if author_id not in AUTHORS:
        raise HTTPException(status_code=404, detail="Author not found")
    books = [b for b in BOOKS.values() if b["author_id"] == author_id]
    return {"books": books, "total": len(books)}

# ---- Orders ----
@app.get("/orders", tags=["orders"], summary="List all orders")
def list_orders():
    return {"orders": list(ORDERS.values()), "total": len(ORDERS)}

@app.post("/orders", tags=["orders"], status_code=201, summary="Create an order")
def create_order(order: OrderCreate):
    total = 0.0
    items = []
    for item in order.items:
        book = BOOKS.get(item.book_id)
        if not book:
            raise HTTPException(status_code=404, detail=f"Book {item.book_id} not found")
        if book["stock"] < item.quantity:
            raise HTTPException(status_code=422, detail=f"Insufficient stock for book {item.book_id}")
        item_total = book["price"] * item.quantity
        total += item_total
        items.append({"book_id": item.book_id, "quantity": item.quantity, "price": book["price"]})
        book["stock"] -= item.quantity

    order_id = str(uuid.uuid4())
    record = {
        "id": order_id,
        "customer_email": order.customer_email,
        "items": items,
        "total": round(total, 2),
        "status": "confirmed",
        "created_at": datetime.datetime.utcnow().isoformat()
    }
    ORDERS[order_id] = record
    return record

@app.get("/orders/{order_id}", tags=["orders"], summary="Get an order by ID")
def get_order(order_id: str):
    order = ORDERS.get(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

@app.get("/orders/{order_id}/items", tags=["orders"], summary="Get items in an order")
def get_order_items(order_id: str):
    order = ORDERS.get(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"items": order["items"], "total": order["total"]}

@app.get("/health")
def health():
    return {"status": "healthy", "service": "bookstore-api"}
