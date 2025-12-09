import React from "react";

const Order = () => {

    return(
      <div>
        <div className="bg-white rounded-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Order</h2>
              <span className="text-sm text-gray-600">Total: _ ETH</span>
            </div>
  
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">Token</th>
                  <th className="text-left py-2">ETH</th>
                  <th className="text-left py-2">Gas</th>
                  <th className="text-left py-2">Time</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="4" className="text-center py-8">
                    <button className="bg-blue-600 text-white px-6 py-2 rounded">LOAD MORE</button>
                  </td>
                </tr>
              </tbody>
            </table>
        </div>
      </div>
        
    )
}

export default Order;